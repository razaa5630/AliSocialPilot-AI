import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";

const brandSchema = z.object({
  id: z.string().optional(),
  organizationId: z.string().optional(),
  name: z.string().min(2),
  tagline: z.string().optional(),
  voiceTone: z.string().default("Professional & Engaging"),
  primaryColor: z.string().default("#6366f1"),
  secondaryColor: z.string().default("#0f172a"),
  guidelines: z.string().optional(),
  keywords: z.array(z.string()).default([]),
  targetPillars: z.array(z.string()).default([]),
});

function computeCompleteness(d: z.infer<typeof brandSchema>): number {
  let score = 25;
  if (d.tagline) score += 15;
  if (d.voiceTone) score += 15;
  if (d.guidelines && d.guidelines.length > 15) score += 20;
  if (d.keywords.length >= 3) score += 15;
  if (d.targetPillars.length >= 2) score += 10;
  return Math.min(100, score);
}

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const brands = await prisma.brandProfile.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { createdAt: "desc" },
    include: {
      organization: {
        select: {
          id: true,
          name: true,
          orgCode: true,
          clientProfile: true,
        },
      },
    },
  });

  return NextResponse.json({ brands });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = brandSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid brand profile data" }, { status: 400 });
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
  const brand = await prisma.brandProfile.create({
    data: {
      organizationId: scope.organizationId as string,
      name: d.name,
      tagline: d.tagline,
      voiceTone: d.voiceTone,
      primaryColor: d.primaryColor,
      secondaryColor: d.secondaryColor,
      guidelines: d.guidelines,
      keywords: d.keywords,
      targetPillars: d.targetPillars,
      completenessScore: computeCompleteness(d),
    },
  });

  return NextResponse.json({ brand }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = brandSchema.safeParse(body);
  if (!parsed.success || !parsed.data.id) {
    return NextResponse.json({ error: "Invalid brand update payload" }, { status: 400 });
  }

  const existing = await prisma.brandProfile.findUnique({ where: { id: parsed.data.id } });
  if (!existing) return NextResponse.json({ error: "Brand profile not found" }, { status: 404 });

  if (
    ctx.allowedOrganizationIds !== "ALL" &&
    !ctx.allowedOrganizationIds.includes(existing.organizationId)
  ) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const d = parsed.data;
  const updated = await prisma.brandProfile.update({
    where: { id: d.id },
    data: {
      name: d.name,
      tagline: d.tagline,
      voiceTone: d.voiceTone,
      primaryColor: d.primaryColor,
      secondaryColor: d.secondaryColor,
      guidelines: d.guidelines,
      keywords: d.keywords,
      targetPillars: d.targetPillars,
      completenessScore: computeCompleteness(d),
    },
  });

  return NextResponse.json({ brand: updated });
}
