import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  verifyPassword,
  signSessionToken,
  SESSION_COOKIE,
  isAgencyRole,
} from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";
  const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many login attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  try {
    const body = await req.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid email or password format" }, { status: 400 });
    }

    const email = parsed.data.email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email },
      include: {
        memberships: {
          include: { organization: true },
        },
      },
    });

    if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
      await logAudit({
        action: "LOGIN_FAILED",
        resource: "AUTH",
        ipAddress: ip,
        details: { email },
      });
      return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
    }

    if (user.status !== "ACTIVE") {
      return NextResponse.json(
        { error: `Account is ${user.status.toLowerCase()}. Contact your agency administrator.` },
        { status: 403 }
      );
    }

    // Check if client organization is suspended/inactive
    if (!isAgencyRole(user.role)) {
      const activeOrgs = user.memberships.filter((m) => m.organization.status === "ACTIVE");
      if (activeOrgs.length === 0) {
        return NextResponse.json(
          { error: "Your organization workspace is currently inactive or suspended." },
          { status: 403 }
        );
      }
    }

    const organizationIds = user.memberships.map((m) => m.organizationId);
    const primaryOrganizationId =
      user.memberships.find((m) => m.isPrimary)?.organizationId ?? organizationIds[0] ?? null;

    const sessionPayload = {
      userId: user.id,
      email: user.email,
      name: user.name,
      role: user.role,
      organizationIds,
      primaryOrganizationId,
    };

    const token = await signSessionToken(sessionPayload);

    await prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    await logAudit({
      userId: user.id,
      organizationId: primaryOrganizationId,
      action: "LOGIN_SUCCESS",
      resource: "AUTH",
      ipAddress: ip,
    });

    const redirectTo = isAgencyRole(user.role) ? "/admin" : "/client";
    const response = NextResponse.json({
      user: {
        id: user.id,
        email: user.email,
        name: user.name,
        role: user.role,
        primaryOrganizationId,
      },
      redirectTo,
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return response;
  } catch (error) {
    console.error("[Login] Error:", error);
    if (!process.env.DATABASE_URL) {
      return NextResponse.json(
        { error: "Database not configured: DATABASE_URL is missing in environment variables." },
        { status: 500 }
      );
    }
    const errObj = error as { code?: string; name?: string };
    if (errObj?.code === "P1001") {
      return NextResponse.json(
        { error: "Cannot reach database server (P1001). Check DATABASE_URL." },
        { status: 500 }
      );
    }
    if (errObj?.code === "P2021" || errObj?.code === "P2022") {
      return NextResponse.json(
        { error: `Database schema not initialized (${errObj.code}). Run prisma db push and db:seed.` },
        { status: 500 }
      );
    }
    const detail = errObj?.code || errObj?.name || "UNKNOWN";
    return NextResponse.json(
      { error: `Authentication service error (${detail})` },
      { status: 500 }
    );
  }
}
