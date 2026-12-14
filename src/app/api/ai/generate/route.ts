import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PlatformType, Prisma } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { generateWithAI } from "@/lib/ai/gateway";
import { logAudit } from "@/lib/audit";

const generateSchema = z.object({
  organizationId: z.string().optional(),
  mode: z.enum([
    "CONTENT_STUDIO",
    "REEL_STUDIO",
    "CREATIVE_STUDIO",
    "PROFILE_OPTIMIZER",
    "CONTENT_CALENDAR",
    "CONTENT_REQUEST",
  ]),
  platform: z
    .enum([
      "INSTAGRAM",
      "FACEBOOK",
      "YOUTUBE",
      "TIKTOK",
      "LINKEDIN",
      "PINTEREST",
      "X",
      "THREADS",
      "TELEGRAM",
    ])
    .default("INSTAGRAM"),
  contentType: z.string().default("Social Post"),
  language: z.string().default("English"),
  tone: z.string().default("Professional"),
  topic: z.string().min(2),
  objective: z.string().optional(),
  aspectRatio: z.string().optional(),
  saveDraft: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const drafts = await prisma.contentDraft.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { createdAt: "desc" },
    take: 40,
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
    },
  });

  return NextResponse.json({ drafts });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = generateSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid AI generation request" }, { status: 400 });
  }

  const d = parsed.data;
  const targetOrgId =
    ctx.session.role === "SUPER_ADMIN" && d.organizationId
      ? d.organizationId
      : ctx.organizationId;

  if (!targetOrgId) {
    return NextResponse.json({ error: "Select a client organization first" }, { status: 400 });
  }

  const scope = orgWhereFilter(ctx, targetOrgId);
  const org = await prisma.organization.findUnique({
    where: { id: scope.organizationId as string },
    include: {
      clientProfile: true,
      brandProfiles: { where: { isDefault: true }, take: 1 },
    },
  });

  if (!org) {
    return NextResponse.json({ error: "Organization not found" }, { status: 404 });
  }

  const brand = org.brandProfiles[0];
  const cp = org.clientProfile;
  const brandContext = [
    `Business: ${cp?.businessName || org.name}`,
    cp?.businessCategory ? `Category: ${cp.businessCategory}` : "",
    cp?.targetAudience ? `Target Audience: ${cp.targetAudience}` : "",
    cp?.brandDescription ? `Description: ${cp.brandDescription}` : "",
    brand?.voiceTone ? `Brand Voice: ${brand.voiceTone}` : "",
    brand?.guidelines ? `Guidelines: ${brand.guidelines}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const systemPrompt = `You are AliSocialPilot AI (${d.mode}). Always strictly tailor content to the client's brand context:\n${brandContext}`;
  const userPrompt = [
    `Platform: ${d.platform}`,
    `Content Type: ${d.contentType}`,
    `Language: ${d.language}`,
    `Tone: ${d.tone}`,
    `Topic: ${d.topic}`,
    d.objective ? `Marketing Objective: ${d.objective}` : "",
    d.aspectRatio ? `Video Aspect Ratio: ${d.aspectRatio}` : "",
    d.mode === "REEL_STUDIO"
      ? "Provide: 1) Scroll-stopping 3s Hook, 2) Scene-by-Scene visual prompts, 3) Voiceover script, 4) Subtitles/Captions, 5) Thumbnail prompt & Video description."
      : d.mode === "CREATIVE_STUDIO"
      ? "Provide: 1) Detailed image generation prompt, 2) Visual layout & typography guidance, 3) Brand color usage, 4) Companion post caption."
      : d.mode === "PROFILE_OPTIMIZER"
      ? "Provide: 1) Bio audit score & gaps, 2) Optimized Bio options, 3) SEO Keywords, 4) CTA recommendations, 5) Profile completeness checklist."
      : "Provide: 1) Headline, 2) Engaging Caption, 3) Call-to-Action (CTA), 4) 8-12 targeted Hashtags.",
  ]
    .filter(Boolean)
    .join("\n");

  const aiResult = await generateWithAI({
    organizationId: org.id,
    feature: d.mode,
    systemPrompt,
    userPrompt,
  });

  let savedDraft = null;
  if (d.saveDraft) {
    savedDraft = await prisma.contentDraft.create({
      data: {
        organizationId: org.id,
        platform: d.platform as PlatformType,
        contentType: `${d.mode}:${d.contentType}`,
        topic: d.topic,
        language: d.language,
        tone: d.tone,
        headline: d.topic.slice(0, 100),
        caption: aiResult.content,
        hashtags: ["#AliSocialPilot", `#${d.platform.toLowerCase()}`],
        scriptData: (d.mode === "REEL_STUDIO"
          ? { aspectRatio: d.aspectRatio || "9:16", mode: "REEL_STUDIO" }
          : undefined) as Prisma.InputJsonValue | undefined,
        isDemoAI: aiResult.isDemo,
      },
    });
  }

  await logAudit({
    userId: ctx.session.userId,
    organizationId: org.id,
    action: `AI_GENERATED_${d.mode}`,
    resource: "CONTENT_DRAFT",
    resourceId: savedDraft?.id,
    ipAddress: ctx.ip,
    details: { provider: aiResult.provider, isDemo: aiResult.isDemo },
  });

  return NextResponse.json({
    result: aiResult,
    draft: savedDraft,
  });
}
