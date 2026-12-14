import { NextRequest, NextResponse } from "next/server";
import { PlatformType } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ platform: string }> }
) {
  const { platform: raw } = await context.params;
  const platform = raw.toUpperCase() as PlatformType;
  const code = req.nextUrl.searchParams.get("code");
  const stateParam = req.nextUrl.searchParams.get("state");

  if (!code || !stateParam) {
    return NextResponse.redirect(new URL("/client/social-accounts?error=missing_oauth_code", req.url));
  }

  try {
    const state = JSON.parse(Buffer.from(stateParam, "base64url").toString("utf8")) as {
      organizationId: string;
      userId: string;
    };

    const platformRow = await prisma.socialPlatform.findUnique({ where: { platform } });
    if (!platformRow || !state.organizationId) {
      return NextResponse.redirect(new URL("/client/social-accounts?error=invalid_state", req.url));
    }

    // Store encrypted authorization code/token placeholder until token exchange endpoint is configured
    const enc = encryptSecret(code);
    const externalId = `${platform.toLowerCase()}-oauth-${Date.now()}`;

    const account = await prisma.socialAccount.create({
      data: {
        organizationId: state.organizationId,
        platformId: platformRow.id,
        platform,
        accountName: `${platformRow.displayName} Account`,
        handle: `@connected_${platform.toLowerCase()}`,
        externalId,
        connectionStatus: "CONNECTED",
        isDemo: false,
        permissions: platformRow.requiredScopes,
        lastSyncedAt: new Date(),
      },
    });

    const conn = await prisma.oAuthConnection.create({
      data: {
        organizationId: state.organizationId,
        socialAccountId: account.id,
        platformId: platformRow.id,
        providerUserId: externalId,
        scopes: platformRow.requiredScopes,
        status: "CONNECTED",
        expiresAt: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
      },
    });

    await prisma.encryptedToken.create({
      data: {
        oauthConnectionId: conn.id,
        encryptedAccess: enc.ciphertext,
        iv: enc.iv,
        authTag: enc.authTag,
      },
    });

    await logAudit({
      userId: state.userId,
      organizationId: state.organizationId,
      action: "OAUTH_CALLBACK_CONNECTED",
      resource: "SOCIAL_ACCOUNT",
      resourceId: account.id,
      details: { platform },
    });

    return NextResponse.redirect(new URL("/client/social-accounts?connected=1", req.url));
  } catch (err) {
    console.error("[OAuth Callback]", err);
    return NextResponse.redirect(new URL("/client/social-accounts?error=oauth_failed", req.url));
  }
}
