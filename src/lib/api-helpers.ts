import { NextRequest, NextResponse } from "next/server";
import { UserRole } from "@prisma/client";
import {
  getSessionFromRequest,
  resolveAuthorizedOrganizationId,
  SessionUser,
  verifyCsrfOrigin,
} from "./auth";
import { checkRateLimit } from "./rate-limit";

export interface ApiContext {
  session: SessionUser;
  organizationId: string | null;
  allowedOrganizationIds: string[] | "ALL";
  ip: string;
}

export async function withAuth(
  req: NextRequest,
  options?: {
    allowedRoles?: UserRole[];
    requestedOrgId?: string | null;
    rateLimitPerMin?: number;
  }
): Promise<{ ctx?: ApiContext; error?: NextResponse }> {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "127.0.0.1";

  if (!verifyCsrfOrigin(req)) {
    return { error: NextResponse.json({ error: "Invalid CSRF origin" }, { status: 403 }) };
  }

  const rl = checkRateLimit(`api:${ip}:${req.nextUrl.pathname}`, options?.rateLimitPerMin ?? 120, 60_000);
  if (!rl.allowed) {
    return { error: NextResponse.json({ error: "Too many requests" }, { status: 429 }) };
  }

  const session = await getSessionFromRequest(req);
  if (!session) {
    return { error: NextResponse.json({ error: "Unauthorized" }, { status: 401 }) };
  }

  if (options?.allowedRoles && !options.allowedRoles.includes(session.role)) {
    return { error: NextResponse.json({ error: "Forbidden: Insufficient role" }, { status: 403 }) };
  }

  const requestedOrg =
    options?.requestedOrgId !== undefined
      ? options.requestedOrgId
      : req.nextUrl.searchParams.get("organizationId");

  const scope = await resolveAuthorizedOrganizationId(session, requestedOrg);
  if (scope.forbidden) {
    return {
      error: NextResponse.json(
        { error: "Forbidden: Organization access denied" },
        { status: 403 }
      ),
    };
  }

  return {
    ctx: {
      session,
      organizationId: scope.organizationId,
      allowedOrganizationIds: scope.allowedIds,
      ip,
    },
  };
}

export function orgWhereFilter(ctx: ApiContext, explicitOrgId?: string | null) {
  if (explicitOrgId) {
    if (ctx.allowedOrganizationIds !== "ALL" && !ctx.allowedOrganizationIds.includes(explicitOrgId)) {
      throw new Error("FORBIDDEN_ORG");
    }
    return { organizationId: explicitOrgId };
  }
  if (ctx.organizationId) {
    return { organizationId: ctx.organizationId };
  }
  if (ctx.allowedOrganizationIds === "ALL") {
    return {};
  }
  return { organizationId: { in: ctx.allowedOrganizationIds } };
}
