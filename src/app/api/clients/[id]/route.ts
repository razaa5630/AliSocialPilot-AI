import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const patchSchema = z.object({
  action: z
    .enum([
      "UPDATE_PROFILE",
      "SET_STATUS",
      "RESET_PASSWORD",
      "SEND_INVITATION",
      "ASSIGN_TEAM",
      "UPDATE_SERVICES",
      "SET_PERMISSIONS",
    ])
    .optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "SUSPENDED"]).optional(),
  requireApproval: z.boolean().optional(),
  newPassword: z.string().min(8).optional(),
  teamUserId: z.string().optional(),
  services: z.array(z.string()).optional(),
  businessName: z.string().optional(),
  clientName: z.string().optional(),
  phone: z.string().optional(),
  businessCategory: z.string().optional(),
  website: z.string().optional(),
  businessLocation: z.string().optional(),
  targetAudience: z.string().optional(),
  preferredLanguage: z.string().optional(),
  timezone: z.string().optional(),
  brandDescription: z.string().optional(),
});

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
    requestedOrgId: id,
  });
  if (error || !ctx) return error!;

  const org = await prisma.organization.findUnique({
    where: { id },
    include: {
      clientProfile: true,
      services: true,
      brandProfiles: true,
      socialAccounts: true,
      members: {
        include: {
          user: { select: { id: true, name: true, email: true, role: true, status: true, lastLoginAt: true } },
        },
      },
      posts: { orderBy: { createdAt: "desc" }, take: 10 },
      auditLogs: { orderBy: { createdAt: "desc" }, take: 15 },
      analyticsSnapshots: { orderBy: { periodDate: "desc" }, take: 14 },
    },
  });

  if (!org) {
    return NextResponse.json({ error: "Client not found" }, { status: 404 });
  }

  return NextResponse.json({ client: org });
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN"],
    requestedOrgId: id,
  });
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = patchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request payload" }, { status: 400 });
  }

  const d = parsed.data;

  if (d.action === "SET_STATUS" && d.status) {
    const updated = await prisma.organization.update({
      where: { id },
      data: { status: d.status },
    });
    await logAudit({
      userId: ctx.session.userId,
      organizationId: id,
      action: `CLIENT_STATUS_${d.status}`,
      resource: "ORGANIZATION",
      resourceId: id,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ client: updated });
  }

  if (d.action === "RESET_PASSWORD" && d.newPassword) {
    const ownerMember = await prisma.organizationMember.findFirst({
      where: { organizationId: id, role: "CLIENT_OWNER" },
    });
    if (!ownerMember) {
      return NextResponse.json({ error: "Client owner not found" }, { status: 404 });
    }
    const passwordHash = await hashPassword(d.newPassword);
    await prisma.user.update({
      where: { id: ownerMember.userId },
      data: { passwordHash },
    });
    await logAudit({
      userId: ctx.session.userId,
      organizationId: id,
      action: "CLIENT_PASSWORD_RESET",
      resource: "USER",
      resourceId: ownerMember.userId,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ ok: true, message: "Client password reset successfully." });
  }

  if (d.action === "SEND_INVITATION") {
    await prisma.clientProfile.update({
      where: { organizationId: id },
      data: { invitedAt: new Date() },
    });
    await logAudit({
      userId: ctx.session.userId,
      organizationId: id,
      action: "CLIENT_INVITATION_LOGGED",
      resource: "ORGANIZATION",
      resourceId: id,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ ok: true, message: "Client invitation timestamp recorded." });
  }

  if (d.action === "ASSIGN_TEAM" && d.teamUserId) {
    await prisma.organizationMember.upsert({
      where: { organizationId_userId: { organizationId: id, userId: d.teamUserId } },
      update: { role: "AGENCY_TEAM_MEMBER" },
      create: { organizationId: id, userId: d.teamUserId, role: "AGENCY_TEAM_MEMBER" },
    });
    await logAudit({
      userId: ctx.session.userId,
      organizationId: id,
      action: "TEAM_MEMBER_ASSIGNED",
      resource: "ORGANIZATION_MEMBER",
      resourceId: d.teamUserId,
      ipAddress: ctx.ip,
    });
    return NextResponse.json({ ok: true });
  }

  if (d.action === "UPDATE_SERVICES" && d.services) {
    await prisma.clientService.deleteMany({ where: { organizationId: id } });
    for (const s of d.services) {
      await prisma.clientService.create({
        data: { organizationId: id, serviceName: s, enabled: true },
      });
    }
    return NextResponse.json({ ok: true });
  }

  // Default: UPDATE_PROFILE / SET_PERMISSIONS
  if (typeof d.requireApproval === "boolean") {
    await prisma.organization.update({
      where: { id },
      data: { requireApproval: d.requireApproval, ...(d.businessName ? { name: d.businessName } : {}) },
    });
  }

  await prisma.clientProfile.update({
    where: { organizationId: id },
    data: {
      ...(d.businessName ? { businessName: d.businessName } : {}),
      ...(d.clientName ? { clientName: d.clientName } : {}),
      ...(d.phone !== undefined ? { phone: d.phone } : {}),
      ...(d.businessCategory ? { businessCategory: d.businessCategory } : {}),
      ...(d.website !== undefined ? { website: d.website } : {}),
      ...(d.businessLocation !== undefined ? { businessLocation: d.businessLocation } : {}),
      ...(d.targetAudience !== undefined ? { targetAudience: d.targetAudience } : {}),
      ...(d.preferredLanguage ? { preferredLanguage: d.preferredLanguage } : {}),
      ...(d.timezone ? { timezone: d.timezone } : {}),
      ...(d.brandDescription !== undefined ? { brandDescription: d.brandDescription } : {}),
    },
  });

  await logAudit({
    userId: ctx.session.userId,
    organizationId: id,
    action: "CLIENT_UPDATED",
    resource: "ORGANIZATION",
    resourceId: id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({ ok: true });
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN"],
    requestedOrgId: id,
  });
  if (error || !ctx) return error!;

  await prisma.organization.delete({ where: { id } });
  await logAudit({
    userId: ctx.session.userId,
    action: "CLIENT_DELETED",
    resource: "ORGANIZATION",
    resourceId: id,
    ipAddress: ctx.ip,
  });

  return NextResponse.json({ ok: true });
}
