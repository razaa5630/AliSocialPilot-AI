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

  const account = await prisma.socialAccount.findUnique({ where: { id } });
  if (!account) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(account.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json();
  const action = body?.action as "DISCONNECT" | "RECONNECT" | undefined;
  const nextStatus =
    action === "DISCONNECT"
      ? "DISCONNECTED"
      : account.isDemo
      ? "DEMO"
      : "CONNECTED";

  const updated = await prisma.socialAccount.update({
    where: { id },
    data: { connectionStatus: nextStatus, lastSyncedAt: new Date() },
  });

  await logAudit({
    userId: ctx.session.userId,
    organizationId: account.organizationId,
    action: action === "DISCONNECT" ? "SOCIAL_DISCONNECTED" : "SOCIAL_RECONNECTED",
    resource: "SOCIAL_ACCOUNT",
    resourceId: id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({ account: updated });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const account = await prisma.socialAccount.findUnique({ where: { id } });
  if (!account) {
    return NextResponse.json({ error: "Account not found" }, { status: 404 });
  }

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(account.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.socialAccount.delete({ where: { id } });
  await logAudit({
    userId: ctx.session.userId,
    organizationId: account.organizationId,
    action: "SOCIAL_ACCOUNT_REMOVED",
    resource: "SOCIAL_ACCOUNT",
    resourceId: id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({ ok: true });
}
