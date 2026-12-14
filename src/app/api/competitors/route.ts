import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PlatformType } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { generateWithAI } from "@/lib/ai/gateway";

const createCompSchema = z.object({
  organizationId: z.string().optional(),
  name: z.string().min(2),
  platform: z.enum([
    "INSTAGRAM",
    "FACEBOOK",
    "YOUTUBE",
    "TIKTOK",
    "LINKEDIN",
    "PINTEREST",
    "X",
    "THREADS",
    "TELEGRAM",
  ]),
  handle: z.string().min(1),
  profileUrl: z.string().optional(),
  industry: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const competitors = await prisma.competitor.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { createdAt: "desc" },
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
      insights: { orderBy: { analyzedAt: "desc" }, take: 3 },
    },
  });

  return NextResponse.json({ competitors });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = createCompSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid competitor data" }, { status: 400 });
  }

  const d = parsed.data;
  const targetOrgId =
    ctx.session.role === "SUPER_ADMIN" && d.organizationId
      ? d.organizationId
      : ctx.organizationId;

  if (!targetOrgId) {
    return NextResponse.json({ error: "Organization is required" }, { status: 400 });
  }

  const scope = orgWhereFilter(ctx, targetOrgId);
  const competitor = await prisma.competitor.create({
    data: {
      organizationId: scope.organizationId as string,
      name: d.name,
      platform: d.platform as PlatformType,
      handle: d.handle,
      profileUrl: d.profileUrl,
      industry: d.industry,
    },
  });

  const aiRes = await generateWithAI({
    organizationId: competitor.organizationId,
    feature: "COMPETITOR_ANALYSIS",
    systemPrompt:
      "You are a Competitor Strategy Analyst. Never fabricate private analytics or claim unavailable metrics are verified.",
    userPrompt: `Analyze positioning, likely content gaps, and weekly opportunities for competitor ${d.name} (${d.handle}) on ${d.platform} in ${d.industry || "their industry"}.`,
  });

  await prisma.competitorInsight.create({
    data: {
      competitorId: competitor.id,
      postingFrequency: "Estimated 3-5x / week (public benchmark)",
      topFormats: ["Short-form Video", "Educational Carousels", "Case Studies"],
      topHashtags: [`#${(d.industry || "Growth").replace(/\s+/g, "")}`, "#IndustryTips"],
      contentGaps: ["Interactive Q&A Reels", "Behind-the-scenes proof"],
      recommendations: [aiRes.content.slice(0, 450)],
      availabilityNote:
        "Private engagement & reach data is not available via public APIs; strategic recommendations are AI-assisted.",
      isDemo: true,
    },
  });

  return NextResponse.json({ competitor }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.competitor.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Not found" }, { status: 404 });

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(existing.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.competitor.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
