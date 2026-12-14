import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { hashPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const createMemberSchema = z.object({
  name: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["AGENCY_TEAM_MEMBER", "CLIENT_CONTENT_APPROVER", "SUPER_ADMIN"]),
  organizationIds: z.array(z.string()).default([]),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const members = await prisma.user.findMany({
    where: { role: { in: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER", "CLIENT_CONTENT_APPROVER"] } },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      email: true,
      role: true,
      status: true,
      lastLoginAt: true,
      memberships: {
        include: { organization: { select: { id: true, name: true, orgCode: true } } },
      },
    },
  });

  return NextResponse.json({ members });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req, { allowedRoles: ["SUPER_ADMIN"] });
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = createMemberSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid team member payload" }, { status: 400 });
  }

  const email = parsed.data.email.toLowerCase().trim();
  const exists = await prisma.user.findUnique({ where: { email } });
  if (exists) {
    return NextResponse.json({ error: "Email already registered" }, { status: 409 });
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const user = await prisma.user.create({
    data: {
      name: parsed.data.name,
      email,
      passwordHash,
      role: parsed.data.role,
      status: "ACTIVE",
    },
  });

  for (const orgId of parsed.data.organizationIds) {
    await prisma.organizationMember.create({
      data: { organizationId: orgId, userId: user.id, role: parsed.data.role },
    });
  }

  await logAudit({
    userId: ctx.session.userId,
    action: "TEAM_MEMBER_CREATED",
    resource: "USER",
    resourceId: user.id,
    ipAddress: ctx.ip,
    details: { role: user.role, email },
  });

  return NextResponse.json({ member: { id: user.id, email: user.email, name: user.name, role: user.role } }, { status: 201 });
}
