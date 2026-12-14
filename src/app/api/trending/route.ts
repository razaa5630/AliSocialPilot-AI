import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PlatformType } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { generateWithAI } from "@/lib/ai/gateway";

const discoverSchema = z.object({
  organizationId: z.string().optional(),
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
  industry: z.string().min(2),
  country: z.string().default("Global"),
  language: z.string().default("English"),
  keyword: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const platform = req.nextUrl.searchParams.get("platform") as PlatformType | null;
  const trends = await prisma.trendDiscovery.findMany({
    where: {
      ...orgWhereFilter(ctx),
      ...(platform ? { platform } : {}),
    },
    orderBy: { createdAt: "desc" },
    take: 30,
  });

  return NextResponse.json({
    trends,
    dataNotice:
      "Trend insights combine configured AI research and authorized public metadata. Restricted platforms are never scraped, and unavailable live metrics are clearly marked.",
  });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = discoverSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid trend search payload" }, { status: 400 });
  }

  const d = parsed.data;
  const targetOrgId =
    ctx.session.role === "SUPER_ADMIN" && d.organizationId
      ? d.organizationId
      : ctx.organizationId;

  const aiRes = await generateWithAI({
    organizationId: targetOrgId,
    feature: "TREND_DISCOVERY",
    systemPrompt:
      "You are a Trend Intelligence researcher. Do not invent fake view counts. Provide realistic topic angles, hashtags, and content formats.",
    userPrompt: `Platform: ${d.platform}, Industry: ${d.industry}, Country: ${d.country}, Language: ${d.language}, Keyword: ${d.keyword || "N/A"}. Suggest a high-relevance trend brief.`,
  });

  const trend = await prisma.trendDiscovery.create({
    data: {
      organizationId: targetOrgId || null,
      platform: d.platform as PlatformType,
      industry: d.industry,
      country: d.country,
      language: d.language,
      title: `${d.industry} — ${d.keyword || d.platform} Trend Brief`,
      summary: aiRes.content,
      hashtags: [`#${d.industry.replace(/\s+/g, "")}`, `#${d.platform.toLowerCase()}`, "#Trending"],
      relevanceScore: 88,
      metricsNote: aiRes.isDemo
        ? "Generated via Demo AI Research (Live trend API not connected)"
        : `Generated via ${aiRes.provider}; live platform engagement metrics require official API access.`,
      isDemo: true,
      publishedAt: new Date(),
    },
  });

  return NextResponse.json({ trend }, { status: 201 });
}
