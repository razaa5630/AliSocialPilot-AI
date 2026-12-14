import { NextRequest, NextResponse } from "next/server";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const whereOrg = orgWhereFilter(ctx);
  const [snapshots, accounts, posts] = await Promise.all([
    prisma.analyticsSnapshot.findMany({
      where: whereOrg,
      orderBy: { periodDate: "asc" },
      include: {
        organization: { select: { name: true, orgCode: true } },
        socialAccount: { select: { accountName: true, handle: true, platform: true } },
      },
    }),
    prisma.socialAccount.findMany({ where: whereOrg }),
    prisma.post.findMany({
      where: { ...whereOrg, status: "PUBLISHED" },
      orderBy: { publishedAt: "desc" },
      take: 10,
    }),
  ]);

  const totals = snapshots.reduce(
    (acc, s) => ({
      reach: acc.reach + s.reach,
      impressions: acc.impressions + s.impressions,
      engagement: acc.engagement + s.engagement,
      likes: acc.likes + s.likes,
      comments: acc.comments + s.comments,
      shares: acc.shares + s.shares,
      saves: acc.saves + s.saves,
      videoViews: acc.videoViews + s.videoViews,
      followerGrowth: acc.followerGrowth + s.followerGrowth,
    }),
    {
      reach: 0,
      impressions: 0,
      engagement: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      videoViews: 0,
      followerGrowth: 0,
    }
  );

  const hasDemoOnly = snapshots.length > 0 && snapshots.every((s) => s.isDemo);

  return NextResponse.json({
    totals,
    snapshots,
    accounts,
    publishedPosts: posts,
    hasDemoOnly,
  });
}
