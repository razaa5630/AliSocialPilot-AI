import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { NextRequest } from "next/server";
import bcrypt from "bcryptjs";
import { UserRole } from "@prisma/client";
import { prisma } from "./prisma";

export const SESSION_COOKIE = "asp_session";

export interface SessionUser {
  userId: string;
  email: string;
  name: string;
  role: UserRole;
  organizationIds: string[];
  primaryOrganizationId: string | null;
}

function getJwtSecret(): Uint8Array {
  const secret = process.env.AUTH_SECRET || "dev_alisocialpilot_jwt_secret_change_in_production_9f8e7d6c5b4a";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function signSessionToken(payload: SessionUser): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getJwtSecret());
}

export async function verifySessionToken(token: string): Promise<SessionUser | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecret());
    if (!payload.userId || !payload.role) return null;
    return {
      userId: String(payload.userId),
      email: String(payload.email || ""),
      name: String(payload.name || ""),
      role: payload.role as UserRole,
      organizationIds: Array.isArray(payload.organizationIds)
        ? payload.organizationIds.map(String)
        : [],
      primaryOrganizationId: payload.primaryOrganizationId
        ? String(payload.primaryOrganizationId)
        : null,
    };
  } catch {
    return null;
  }
}

export async function getSession(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getSessionFromRequest(req: NextRequest): Promise<SessionUser | null> {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export function isAgencyRole(role: UserRole): boolean {
  return role === "SUPER_ADMIN" || role === "AGENCY_TEAM_MEMBER";
}

export function isClientRole(role: UserRole): boolean {
  return role === "CLIENT_OWNER" || role === "CLIENT_CONTENT_APPROVER";
}

/**
 * Enforces strict multi-tenant organization isolation.
 * Client users can NEVER access any organization other than their own.
 * Agency team members can only access organizations they are assigned to.
 */
export async function resolveAuthorizedOrganizationId(
  session: SessionUser,
  requestedOrgId?: string | null
): Promise<{ organizationId: string | null; allowedIds: string[] | "ALL"; forbidden: boolean }> {
  if (isClientRole(session.role)) {
    const memberships = await prisma.organizationMember.findMany({
      where: { userId: session.userId },
      select: { organizationId: true },
    });
    const ownIds = memberships.map((m) => m.organizationId);
    const primary = ownIds[0] ?? session.primaryOrganizationId;

    if (requestedOrgId && !ownIds.includes(requestedOrgId)) {
      return { organizationId: null, allowedIds: ownIds, forbidden: true };
    }
    return { organizationId: requestedOrgId ?? primary ?? null, allowedIds: ownIds, forbidden: false };
  }

  if (session.role === "AGENCY_TEAM_MEMBER") {
    const memberships = await prisma.organizationMember.findMany({
      where: { userId: session.userId },
      select: { organizationId: true },
    });
    const assignedIds = memberships.map((m) => m.organizationId);
    if (requestedOrgId && !assignedIds.includes(requestedOrgId)) {
      return { organizationId: null, allowedIds: assignedIds, forbidden: true };
    }
    return {
      organizationId: requestedOrgId ?? assignedIds[0] ?? null,
      allowedIds: assignedIds,
      forbidden: false,
    };
  }

  // SUPER_ADMIN
  return {
    organizationId: requestedOrgId ?? null,
    allowedIds: "ALL",
    forbidden: false,
  };
}

export function verifyCsrfOrigin(req: NextRequest): boolean {
  const method = req.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;
  const origin = req.headers.get("origin");
  if (!origin) return true; // Same-origin fetch or non-browser client
  const host = req.headers.get("host");
  if (!host) return false;
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}
