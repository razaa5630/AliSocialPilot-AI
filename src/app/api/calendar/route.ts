import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PlatformType, PostStatus } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

const createCalSchema = z.object({
  organizationId: z.string().optional(),
  title: z.string().min(2),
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
  scheduledDate: z.string(),
  timezone: z.string().default("UTC"),
  colorTag: z.string().default("#6366f1"),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const platform = req.nextUrl.searchParams.get("platform") as PlatformType | null;
  const status = req.nextUrl.searchParams.get("status") as PostStatus | null;

  const entries = await prisma.contentCalendar.findMany({
    where: {
      ...orgWhereFilter(ctx),
      ...(platform ? { platform } : {}),
      ...(status ? { status } : {}),
    },
    orderBy: { scheduledDate: "asc" },
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
      post: { select: { id: true, caption: true, status: true } },
    },
  });

  return NextResponse.json({ entries });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = createCalSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid calendar entry" }, { status: 400 });
  }

  const targetOrgId =
    ctx.session.role === "SUPER_ADMIN" && parsed.data.organizationId
      ? parsed.data.organizationId
      : ctx.organizationId;

  if (!targetOrgId) {
    return NextResponse.json({ error: "Organization is required" }, { status: 400 });
  }

  const scope = orgWhereFilter(ctx, targetOrgId);
  const entry = await prisma.contentCalendar.create({
    data: {
      organizationId: scope.organizationId as string,
      title: parsed.data.title,
      platform: parsed.data.platform as PlatformType,
      scheduledDate: new Date(parsed.data.scheduledDate),
      timezone: parsed.data.timezone,
      colorTag: parsed.data.colorTag,
    },
  });

  return NextResponse.json({ entry }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const id = body?.id as string;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.contentCalendar.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Entry not found" }, { status: 404 });

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(existing.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const updated = await prisma.contentCalendar.update({
    where: { id },
    data: {
      ...(body.scheduledDate ? { scheduledDate: new Date(body.scheduledDate) } : {}),
      ...(body.title ? { title: body.title } : {}),
      ...(body.status ? { status: body.status } : {}),
      ...(body.timezone ? { timezone: body.timezone } : {}),
    },
  });

  return NextResponse.json({ entry: updated });
}

export async function DELETE(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.contentCalendar.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Entry not found" }, { status: 404 });

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(existing.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.contentCalendar.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
