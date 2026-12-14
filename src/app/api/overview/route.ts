import { NextRequest, NextResponse } from "next/server";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { isAgencyRole } from "@/lib/auth";

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const whereOrg = orgWhereFilter(ctx);

  if (isAgencyRole(ctx.session.role)) {
    const orgFilter =
      ctx.allowedOrganizationIds === "ALL"
        ? {}
        : { id: { in: ctx.allowedOrganizationIds } };

    const [
      totalClients,
      activeClients,
      inactiveClients,
      totalSocialAccounts,
      scheduledPosts,
      publishedPosts,
      pendingApprovals,
      failedJobs,
      aiUsageAgg,
      enabledWorkflows,
      recentAudits,
    ] = await Promise.all([
      prisma.organization.count({ where: orgFilter }),
      prisma.organization.count({ where: { ...orgFilter, status: "ACTIVE" } }),
      prisma.organization.count({ where: { ...orgFilter, status: { not: "ACTIVE" } } }),
      prisma.socialAccount.count({ where: whereOrg }),
      prisma.post.count({ where: { ...whereOrg, status: "SCHEDULED" } }),
      prisma.post.count({ where: { ...whereOrg, status: "PUBLISHED" } }),
      prisma.approvalRequest.count({ where: { ...whereOrg, status: "PENDING" } }),
      prisma.publishingJob.count({ where: { ...whereOrg, status: "FAILED" } }),
      prisma.aIUsageLog.aggregate({
        where: whereOrg,
        _sum: { totalTokens: true },
        _count: { id: true },
      }),
      prisma.automationWorkflow.count({ where: { ...whereOrg, isEnabled: true } }),
      prisma.auditLog.findMany({
        where: whereOrg,
        orderBy: { createdAt: "desc" },
        take: 10,
        include: {
          user: { select: { name: true, email: true, role: true } },
          organization: { select: { name: true, orgCode: true } },
        },
      }),
    ]);

    return NextResponse.json({
      mode: "AGENCY",
      metrics: {
        totalClients,
        activeClients,
        inactiveClients,
        totalSocialAccounts,
        scheduledPosts,
        publishedPosts,
        pendingApprovals,
        failedJobs,
        totalAiTokens: aiUsageAgg._sum.totalTokens ?? 0,
        totalAiRequests: aiUsageAgg._count.id ?? 0,
        enabledWorkflows,
      },
      recentActivities: recentAudits,
    });
  }

  // Client Overview (strictly isolated to their organization)
  const [
    socialAccounts,
    scheduledPosts,
    publishedPosts,
    pendingApprovals,
    recentPosts,
    analytics,
  ] = await Promise.all([
    prisma.socialAccount.findMany({ where: whereOrg }),
    prisma.post.count({ where: { ...whereOrg, status: "SCHEDULED" } }),
    prisma.post.count({ where: { ...whereOrg, status: "PUBLISHED" } }),
    prisma.approvalRequest.count({ where: { ...whereOrg, status: "PENDING" } }),
    prisma.post.findMany({
      where: whereOrg,
      orderBy: { updatedAt: "desc" },
      take: 5,
    }),
    prisma.analyticsSnapshot.findMany({
      where: whereOrg,
      orderBy: { periodDate: "asc" },
      take: 30,
    }),
  ]);

  const totalFollowers = socialAccounts.reduce((acc, a) => acc + a.followersCount, 0);
  const totalEngagement = analytics.reduce((acc, a) => acc + a.engagement, 0);
  const totalFollowerGrowth = analytics.reduce((acc, a) => acc + a.followerGrowth, 0);

  return NextResponse.json({
    mode: "CLIENT",
    metrics: {
      connectedAccounts: socialAccounts.length,
      totalFollowers,
      scheduledPosts,
      publishedPosts,
      pendingApprovals,
      totalEngagement,
      totalFollowerGrowth,
    },
    socialAccounts,
    recentPosts,
    analytics,
  });
}
