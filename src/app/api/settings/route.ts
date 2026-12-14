import { NextRequest, NextResponse } from "next/server";
import { withAuth } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req, { allowedRoles: ["SUPER_ADMIN"] });
  if (error || !ctx) return error!;

  const exportBackup = req.nextUrl.searchParams.get("backup") === "1";
  if (exportBackup) {
    const [organizations, users, posts, workflows] = await Promise.all([
      prisma.organization.findMany({ include: { clientProfile: true, brandProfiles: true } }),
      prisma.user.findMany({ select: { id: true, email: true, name: true, role: true, status: true } }),
      prisma.post.findMany({ take: 500 }),
      prisma.automationWorkflow.findMany(),
    ]);

    await logAudit({
      userId: ctx.session.userId,
      action: "DATABASE_BACKUP_EXPORTED",
      resource: "SYSTEM",
      ipAddress: ctx.ip,
    });

    return NextResponse.json({
      exportedAt: new Date().toISOString(),
      platform: "AliSocialPilot AI",
      data: { organizations, users, posts, workflows },
    });
  }

  const auditLogs = await prisma.auditLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      user: { select: { name: true, email: true, role: true } },
      organization: { select: { name: true, orgCode: true } },
    },
  });

  return NextResponse.json({
    auditLogs,
    securityStatus: {
      encryption: "AES-256-GCM (Server-side)",
      sessionAuth: "HTTP-Only Signed JWT (HS256)",
      csrfProtection: "Origin & Host Verification",
      rateLimiting: "Sliding Window Active",
      publicRegistration: false,
    },
  });
}
