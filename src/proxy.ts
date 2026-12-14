import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { verifySessionToken, SESSION_COOKIE, isAgencyRole, isClientRole } from "@/lib/auth";

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  const isAdminRoute = pathname.startsWith("/admin");
  const isClientRoute = pathname.startsWith("/client");
  const isProtectedApi = pathname.startsWith("/api/admin") || pathname.startsWith("/api/client");

  if (!isAdminRoute && !isClientRoute && !isProtectedApi) {
    return NextResponse.next();
  }

  const token = request.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;

  if (!session) {
    if (isProtectedApi) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("redirect", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (isAdminRoute && !isAgencyRole(session.role)) {
    return NextResponse.redirect(new URL("/client", request.url));
  }

  if (isClientRoute && !isClientRole(session.role)) {
    return NextResponse.redirect(new URL("/admin", request.url));
  }

  if (pathname.startsWith("/api/admin") && !isAgencyRole(session.role)) {
    return NextResponse.json({ error: "Forbidden: Agency access required" }, { status: 403 });
  }

  if (pathname.startsWith("/api/client") && !isClientRole(session.role)) {
    return NextResponse.json({ error: "Forbidden: Client access required" }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/admin/:path*", "/client/:path*", "/api/admin/:path*", "/api/client/:path*"],
};
