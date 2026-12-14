import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { ApprovalStatus, PostStatus } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { createNotification, logAudit } from "@/lib/audit";

const decideSchema = z.object({
  approvalRequestId: z.string(),
  decision: z.enum(["APPROVED", "REJECTED", "REVISION_REQUESTED", "COMMENT"]),
  comment: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const requests = await prisma.approvalRequest.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { requestedAt: "desc" },
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
      post: {
        include: {
          createdBy: { select: { name: true, role: true } },
          media: { include: { mediaAsset: true } },
        },
      },
      reviewer: { select: { name: true, email: true } },
      comments: {
        orderBy: { createdAt: "asc" },
        include: { author: { select: { name: true, role: true } } },
      },
    },
  });

  return NextResponse.json({ approvals: requests });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = decideSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid approval payload" }, { status: 400 });
  }

  const { approvalRequestId, decision, comment } = parsed.data;
  const approval = await prisma.approvalRequest.findUnique({
    where: { id: approvalRequestId },
    include: { post: true },
  });

  if (!approval) {
    return NextResponse.json({ error: "Approval request not found" }, { status: 404 });
  }

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(approval.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  if (comment && comment.trim().length > 0) {
    await prisma.approvalComment.create({
      data: {
        approvalRequestId: approval.id,
        authorId: ctx.session.userId,
        comment: comment.trim(),
      },
    });
  }

  if (decision !== "COMMENT") {
    const postStatusMap: Record<"APPROVED" | "REJECTED" | "REVISION_REQUESTED", PostStatus> = {
      APPROVED: approval.post.scheduledFor ? "SCHEDULED" : "APPROVED",
      REJECTED: "REJECTED",
      REVISION_REQUESTED: "REVISION_REQUESTED",
    };

    await prisma.approvalRequest.update({
      where: { id: approval.id },
      data: {
        status: decision as ApprovalStatus,
        reviewerId: ctx.session.userId,
        decidedAt: new Date(),
        decisionNotes: comment || null,
      },
    });

    await prisma.post.update({
      where: { id: approval.postId },
      data: { status: postStatusMap[decision] },
    });

    await createNotification({
      organizationId: approval.organizationId,
      title: `Content ${decision.replace("_", " ")}`,
      message: `${ctx.session.name} marked "${approval.post.title}" as ${decision}.`,
      category: "APPROVAL",
      actionUrl: "/admin/publishing",
    });

    await logAudit({
      userId: ctx.session.userId,
      organizationId: approval.organizationId,
      action: `APPROVAL_${decision}`,
      resource: "APPROVAL_REQUEST",
      resourceId: approval.id,
      ipAddress: ctx.ip,
      details: { postId: approval.postId, comment },
    });
  }

  return NextResponse.json({ ok: true });
}
