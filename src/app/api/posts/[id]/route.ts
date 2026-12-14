import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const post = await prisma.post.findUnique({ where: { id } });
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(post.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const updated = await prisma.post.update({
    where: { id },
    data: {
      ...(body.title ? { title: body.title } : {}),
      ...(body.caption ? { caption: body.caption } : {}),
      ...(body.status ? { status: body.status } : {}),
      ...(body.scheduledFor ? { scheduledFor: new Date(body.scheduledFor) } : {}),
    },
  });

  return NextResponse.json({ post: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const post = await prisma.post.findUnique({ where: { id } });
  if (!post) return NextResponse.json({ error: "Post not found" }, { status: 404 });

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(post.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.post.delete({ where: { id } });
  await logAudit({
    userId: ctx.session.userId,
    organizationId: post.organizationId,
    action: "POST_DELETED",
    resource: "POST",
    resourceId: id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({ ok: true });
}
