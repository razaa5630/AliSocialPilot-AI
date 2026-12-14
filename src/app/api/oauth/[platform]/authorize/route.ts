import { NextRequest, NextResponse } from "next/server";
import { PlatformType } from "@prisma/client";
import { withAuth } from "@/lib/api-helpers";
import { buildOAuthAuthorizeUrl, isPlatformOAuthConfigured } from "@/lib/social/capabilities";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const { platform: raw } = await context.params;
  const platform = raw.toUpperCase() as PlatformType;

  if (!isPlatformOAuthConfigured(platform)) {
    return NextResponse.json(
      {
        configured: false,
        message: `Official OAuth credentials (${platform}_CLIENT_ID / _CLIENT_SECRET) are not set in .env. Use Sandbox/Demo connection or configure official app credentials.`,
      },
      { status: 400 }
    );
  }

  const orgId = ctx.organizationId || req.nextUrl.searchParams.get("organizationId") || "";
  const state = Buffer.from(JSON.stringify({ organizationId: orgId, userId: ctx.session.userId })).toString("base64url");
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || req.nextUrl.origin;
  const redirectUri = `${baseUrl}/api/oauth/${platform.toLowerCase()}/callback`;

  const authUrl = buildOAuthAuthorizeUrl(platform, state, redirectUri);
  if (!authUrl) {
    return NextResponse.json({ error: "OAuth authorize URL unavailable for this platform" }, { status: 400 });
  }

  return NextResponse.json({ configured: true, authorizeUrl: authUrl });
}
