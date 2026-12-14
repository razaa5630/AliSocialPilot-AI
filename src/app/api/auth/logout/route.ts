import { NextRequest, NextResponse } from "next/server";
import { getSessionFromRequest, SESSION_COOKIE } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const session = await getSessionFromRequest(req);
  if (session) {
    await logAudit({
      userId: session.userId,
      organizationId: session.primaryOrganizationId,
      action: "LOGOUT",
      resource: "AUTH",
    });
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}
