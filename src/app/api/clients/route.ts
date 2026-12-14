import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { slugify } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

const createClientSchema = z.object({
  businessName: z.string().min(2),
  clientName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  phone: z.string().optional(),
  businessCategory: z.string().min(2),
  website: z.string().optional(),
  businessLocation: z.string().optional(),
  targetAudience: z.string().optional(),
  preferredLanguage: z.string().default("English"),
  timezone: z.string().default("UTC"),
  brandDescription: z.string().optional(),
  assignedServices: z.array(z.string()).default([]),
  requireApproval: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const where =
    ctx.allowedOrganizationIds === "ALL"
      ? {}
      : { id: { in: ctx.allowedOrganizationIds } };

  const organizations = await prisma.organization.findMany({
    where,
    orderBy: { createdAt: "desc" },
    include: {
      clientProfile: true,
      services: true,
      _count: {
        select: {
          socialAccounts: true,
          posts: true,
          approvalRequests: true,
          members: true,
        },
      },
    },
  });

  return NextResponse.json({ clients: organizations });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN"],
  });
  if (error || !ctx) return error!;

  try {
    const body = await req.json();
    const parsed = createClientSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Validation failed", issues: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const d = parsed.data;
    const email = d.email.toLowerCase().trim();
    const existingUser = await prisma.user.findUnique({ where: { email } });
    if (existingUser) {
      return NextResponse.json(
        { error: "A user with this email already exists." },
        { status: 409 }
      );
    }

    const count = await prisma.organization.count();
    const orgCode = `ORG-${1001 + count + Math.floor(Math.random() * 90)}`;
    const slug = `${slugify(d.businessName)}-${Date.now().toString().slice(-4)}`;
    const passwordHash = await hashPassword(d.password);

    const created = await prisma.$transaction(async (tx) => {
      const org = await tx.organization.create({
        data: {
          orgCode,
          name: d.businessName,
          slug,
          status: "ACTIVE",
          requireApproval: d.requireApproval,
        },
      });

      const user = await tx.user.create({
        data: {
          email,
          name: d.clientName,
          passwordHash,
          role: "CLIENT_OWNER",
          status: "ACTIVE",
          phone: d.phone,
        },
      });

      await tx.organizationMember.create({
        data: {
          organizationId: org.id,
          userId: user.id,
          role: "CLIENT_OWNER",
          isPrimary: true,
        },
      });

      await tx.clientProfile.create({
        data: {
          organizationId: org.id,
          businessName: d.businessName,
          clientName: d.clientName,
          email,
          phone: d.phone,
          businessCategory: d.businessCategory,
          website: d.website,
          businessLocation: d.businessLocation,
          targetAudience: d.targetAudience,
          preferredLanguage: d.preferredLanguage,
          timezone: d.timezone,
          brandDescription: d.brandDescription,
          invitedAt: new Date(),
        },
      });

      await tx.brandProfile.create({
        data: {
          organizationId: org.id,
          name: `${d.businessName} Brand`,
          voiceTone: "Professional & Engaging",
          guidelines: d.brandDescription || "",
          isDefault: true,
          completenessScore: 55,
        },
      });

      for (const svc of d.assignedServices) {
        await tx.clientService.create({
          data: {
            organizationId: org.id,
            serviceName: svc,
            enabled: true,
          },
        });
      }

      return { org, user };
    });

    await logAudit({
      userId: ctx.session.userId,
      organizationId: created.org.id,
      action: "CLIENT_CREATED",
      resource: "ORGANIZATION",
      resourceId: created.org.id,
      ipAddress: ctx.ip,
      details: { orgCode: created.org.orgCode, email },
    });

    return NextResponse.json({ client: created.org }, { status: 201 });
  } catch (err) {
    console.error("[Clients POST]", err);
    return NextResponse.json({ error: "Failed to create client" }, { status: 500 });
  }
}
