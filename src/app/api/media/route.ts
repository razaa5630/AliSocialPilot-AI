import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { MediaType } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

const createMediaSchema = z.object({
  organizationId: z.string().optional(),
  name: z.string().min(1),
  type: z.enum(["IMAGE", "VIDEO", "GRAPHIC", "THUMBNAIL", "LOGO", "DOCUMENT"]).default("IMAGE"),
  mimeType: z.string().default("image/png"),
  sizeBytes: z.number().int().nonnegative().default(120000),
  url: z.string().min(1),
  tags: z.array(z.string()).default([]),
  isGenerated: z.boolean().default(false),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const type = req.nextUrl.searchParams.get("type") as MediaType | null;
  const q = req.nextUrl.searchParams.get("q")?.trim();

  const assets = await prisma.mediaAsset.findMany({
    where: {
      ...orgWhereFilter(ctx),
      ...(type ? { type } : {}),
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
    },
    orderBy: { createdAt: "desc" },
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
    },
  });

  return NextResponse.json({ assets });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = createMediaSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid media payload" }, { status: 400 });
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
  const asset = await prisma.mediaAsset.create({
    data: {
      organizationId: scope.organizationId as string,
      name: d.name,
      type: d.type as MediaType,
      mimeType: d.mimeType,
      sizeBytes: d.sizeBytes,
      url: d.url,
      tags: d.tags,
      isGenerated: d.isGenerated,
    },
  });

  return NextResponse.json({ asset }, { status: 201 });
}

export async function DELETE(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const id = req.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const existing = await prisma.mediaAsset.findUnique({ where: { id } });
  if (!existing) return NextResponse.json({ error: "Asset not found" }, { status: 404 });

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(existing.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  await prisma.mediaAsset.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}
