import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PlatformType, PostStatus, Prisma } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { executePublishingJob } from "@/lib/social/publisher";
import { createNotification, logAudit } from "@/lib/audit";

const createPostSchema = z.object({
  organizationId: z.string().optional(),
  brandProfileId: z.string().optional(),
  title: z.string().min(2),
  caption: z.string().min(1),
  hashtags: z.array(z.string()).default([]),
  cta: z.string().optional(),
  platformCaptions: z.record(z.string(), z.string()).default({}),
  socialAccountIds: z.array(z.string()).default([]),
  targetPlatforms: z
    .array(
      z.enum([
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
    )
    .default(["INSTAGRAM"]),
  action: z.enum(["DRAFT", "SUBMIT_APPROVAL", "SCHEDULE", "PUBLISH_NOW"]).default("DRAFT"),
  scheduledFor: z.string().optional(),
  timezone: z.string().default("UTC"),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const status = req.nextUrl.searchParams.get("status") as PostStatus | null;
  const posts = await prisma.post.findMany({
    where: {
      ...orgWhereFilter(ctx),
      ...(status ? { status } : {}),
    },
    orderBy: { updatedAt: "desc" },
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
      createdBy: { select: { id: true, name: true, role: true } },
      approvalRequests: { orderBy: { createdAt: "desc" }, take: 1 },
      publishingJobs: {
        include: { socialAccount: { select: { accountName: true, handle: true, platform: true } } },
      },
    },
  });

  return NextResponse.json({ posts });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  if (ctx.session.role === "CLIENT_CONTENT_APPROVER") {
    return NextResponse.json({ error: "Approvers cannot create posts" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = createPostSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid post payload", issues: parsed.error.flatten() }, { status: 400 });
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
  const orgId = scope.organizationId as string;

  const statusMap: Record<typeof d.action, PostStatus> = {
    DRAFT: "DRAFT",
    SUBMIT_APPROVAL: "PENDING_APPROVAL",
    SCHEDULE: "SCHEDULED",
    PUBLISH_NOW: "PUBLISHING",
  };

  const scheduledDate = d.scheduledFor ? new Date(d.scheduledFor) : new Date();
  const post = await prisma.post.create({
    data: {
      organizationId: orgId,
      brandProfileId: d.brandProfileId || null,
      createdById: ctx.session.userId,
      title: d.title,
      caption: d.caption,
      hashtags: d.hashtags,
      cta: d.cta,
      platformCaptions: d.platformCaptions as Prisma.InputJsonValue,
      targetPlatforms: d.targetPlatforms as PlatformType[],
      status: statusMap[d.action],
      scheduledFor: d.action === "SCHEDULE" ? scheduledDate : null,
      timezone: d.timezone,
    },
  });

  if (d.action === "SUBMIT_APPROVAL") {
    await prisma.approvalRequest.create({
      data: {
        organizationId: orgId,
        postId: post.id,
        status: "PENDING",
      },
    });
    await createNotification({
      organizationId: orgId,
      title: "New Post Awaiting Approval",
      message: `"${post.title}" has been submitted to the Client Approval Center.`,
      category: "APPROVAL",
      actionUrl: "/client/approvals",
    });
  }

  if (d.action === "SCHEDULE" && d.targetPlatforms.length > 0) {
    await prisma.contentCalendar.create({
      data: {
        organizationId: orgId,
        postId: post.id,
        title: post.title,
        platform: d.targetPlatforms[0] as PlatformType,
        scheduledDate,
        timezone: d.timezone,
        status: "SCHEDULED",
      },
    });
  }

  const publishResults = [];
  if (d.action === "SCHEDULE" || d.action === "PUBLISH_NOW") {
    const accounts = await prisma.socialAccount.findMany({
      where: {
        organizationId: orgId,
        ...(d.socialAccountIds.length > 0
          ? { id: { in: d.socialAccountIds } }
          : { platform: { in: d.targetPlatforms as PlatformType[] } }),
      },
    });

    for (const acc of accounts) {
      const job = await prisma.publishingJob.create({
        data: {
          organizationId: orgId,
          postId: post.id,
          socialAccountId: acc.id,
          platform: acc.platform,
          status: "QUEUED",
          scheduledAt: scheduledDate,
        },
      });
      if (d.action === "PUBLISH_NOW") {
        publishResults.push(await executePublishingJob(job.id));
      }
    }
  }

  await logAudit({
    userId: ctx.session.userId,
    organizationId: orgId,
    action: `POST_${d.action}`,
    resource: "POST",
    resourceId: post.id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({ post, publishResults }, { status: 201 });
}
