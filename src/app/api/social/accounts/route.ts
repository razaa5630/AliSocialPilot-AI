import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { PlatformType } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import {
  PLATFORM_CAPABILITIES,
  isPlatformOAuthConfigured,
} from "@/lib/social/capabilities";
import { encryptSecret } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";

const connectSchema = z.object({
  organizationId: z.string().optional(),
  platform: z.enum([
    "INSTAGRAM",
    "FACEBOOK",
    "YOUTUBE",
    "TIKTOK",
    "LINKEDIN",
    "PINTEREST",
    "X",
    "THREADS",
    "TELEGRAM",
  ]),
  accountName: z.string().min(1),
  handle: z.string().min(1),
  externalId: z.string().optional(),
  mode: z.enum(["DEMO", "TELEGRAM_BOT"]).default("DEMO"),
  telegramBotToken: z.string().optional(),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const accounts = await prisma.socialAccount.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { createdAt: "desc" },
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
      socialPlatform: true,
      oauthConnections: {
        select: { id: true, status: true, expiresAt: true, lastRefreshedAt: true, scopes: true },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const registry = Object.values(PLATFORM_CAPABILITIES).map((cap) => ({
    ...cap,
    oauthConfigured: isPlatformOAuthConfigured(cap.platform),
  }));

  return NextResponse.json({ accounts, registry });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  if (ctx.session.role === "CLIENT_CONTENT_APPROVER") {
    return NextResponse.json({ error: "Approvers cannot connect social accounts" }, { status: 403 });
  }

  const body = await req.json();
  const parsed = connectSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid social account data" }, { status: 400 });
  }

  const targetOrgId =
    ctx.session.role === "SUPER_ADMIN" && parsed.data.organizationId
      ? parsed.data.organizationId
      : ctx.organizationId;

  if (!targetOrgId) {
    return NextResponse.json({ error: "Organization context is required" }, { status: 400 });
  }

  const scopeFilter = orgWhereFilter(ctx, targetOrgId);
  const platformRow = await prisma.socialPlatform.findUnique({
    where: { platform: parsed.data.platform as PlatformType },
  });

  if (!platformRow) {
    return NextResponse.json({ error: "Platform not registered" }, { status: 404 });
  }

  const externalId = parsed.data.externalId || `${parsed.data.platform.toLowerCase()}-${Date.now()}`;
  const isTelegramBot = parsed.data.mode === "TELEGRAM_BOT" && parsed.data.telegramBotToken;

  const account = await prisma.socialAccount.create({
    data: {
      organizationId: scopeFilter.organizationId as string,
      platformId: platformRow.id,
      platform: parsed.data.platform,
      accountName: parsed.data.accountName,
      handle: parsed.data.handle,
      externalId,
      connectionStatus: isTelegramBot ? "CONNECTED" : "DEMO",
      isDemo: !isTelegramBot,
      permissions: platformRow.requiredScopes,
      lastSyncedAt: new Date(),
    },
  });

  if (isTelegramBot && parsed.data.telegramBotToken) {
    const enc = encryptSecret(parsed.data.telegramBotToken);
    const conn = await prisma.oAuthConnection.create({
      data: {
        organizationId: account.organizationId,
        socialAccountId: account.id,
        platformId: platformRow.id,
        providerUserId: externalId,
        scopes: ["bot_admin_channel"],
        status: "CONNECTED",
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
  }

  await logAudit({
    userId: ctx.session.userId,
    organizationId: account.organizationId,
    action: isTelegramBot ? "SOCIAL_ACCOUNT_CONNECTED" : "SOCIAL_DEMO_CONNECTED",
    resource: "SOCIAL_ACCOUNT",
    resourceId: account.id,
    ipAddress: ctx.ip,
    details: { platform: account.platform, handle: account.handle },
  });

  return NextResponse.json({ account }, { status: 201 });
}
