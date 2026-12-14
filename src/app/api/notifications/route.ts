import { NextRequest, NextResponse } from "next/server";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const notifications = await prisma.notification.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { createdAt: "desc" },
    take: 40,
  });

  return NextResponse.json({ notifications });
}

export async function PATCH(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const id = body?.id as string | undefined;

  if (id) {
    await prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  } else {
    await prisma.notification.updateMany({
      where: orgWhereFilter(ctx),
      data: { isRead: true },
    });
  }

  return NextResponse.json({ ok: true });
}
