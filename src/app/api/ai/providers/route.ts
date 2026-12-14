import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { withAuth } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { encryptSecret } from "@/lib/crypto";
import { logAudit } from "@/lib/audit";

const updateProviderSchema = z.object({
  id: z.string(),
  isEnabled: z.boolean().optional(),
  apiKey: z.string().optional(),
  defaultModel: z.string().optional(),
  fallbackModel: z.string().optional(),
  monthlyLimit: z.number().int().positive().nullable().optional(),
  baseUrl: z.string().nullable().optional(),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const providers = await prisma.aIProvider.findMany({
    orderBy: { providerType: "asc" },
    include: { models: true },
  });

  const usageLogs = await prisma.aIUsageLog.findMany({
    orderBy: { createdAt: "desc" },
    take: 25,
    include: {
      provider: { select: { displayName: true, providerType: true } },
      organization: { select: { name: true, orgCode: true } },
    },
  });

  // Never expose encryptedApiKey / iv / authTag to client!
  const sanitized = providers.map((p) => ({
    id: p.id,
    providerType: p.providerType,
    displayName: p.displayName,
    isEnabled: p.isEnabled,
    hasApiKey: Boolean(p.encryptedApiKey),
    baseUrl: p.baseUrl,
    defaultModel: p.defaultModel,
    fallbackModel: p.fallbackModel,
    monthlyLimit: p.monthlyLimit,
    requestsCount: p.requestsCount,
    errorCount: p.errorCount,
    lastError: p.lastError,
    models: p.models,
    updatedAt: p.updatedAt,
  }));

  return NextResponse.json({ providers: sanitized, usageLogs });
}

export async function PATCH(req: NextRequest) {
  const { ctx, error } = await withAuth(req, { allowedRoles: ["SUPER_ADMIN"] });
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = updateProviderSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid AI provider settings" }, { status: 400 });
  }

  const d = parsed.data;
  const updateData: Record<string, unknown> = {};

  if (typeof d.isEnabled === "boolean") updateData.isEnabled = d.isEnabled;
  if (d.defaultModel !== undefined) updateData.defaultModel = d.defaultModel;
  if (d.fallbackModel !== undefined) updateData.fallbackModel = d.fallbackModel;
  if (d.monthlyLimit !== undefined) updateData.monthlyLimit = d.monthlyLimit;
  if (d.baseUrl !== undefined) updateData.baseUrl = d.baseUrl;

  if (d.apiKey && d.apiKey.trim().length > 0) {
    const enc = encryptSecret(d.apiKey.trim());
    updateData.encryptedApiKey = enc.ciphertext;
    updateData.apiKeyIv = enc.iv;
    updateData.apiKeyAuthTag = enc.authTag;
  }

  const updated = await prisma.aIProvider.update({
    where: { id: d.id },
    data: updateData,
    select: {
      id: true,
      providerType: true,
      displayName: true,
      isEnabled: true,
      defaultModel: true,
      fallbackModel: true,
    },
  });

  await logAudit({
    userId: ctx.session.userId,
    action: "AI_PROVIDER_UPDATED",
    resource: "AI_PROVIDER",
    resourceId: d.id,
    ipAddress: ctx.ip,
    details: { updatedApiKey: Boolean(d.apiKey), isEnabled: d.isEnabled },
  });

  return NextResponse.json({ provider: updated });
}
