import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export async function logAudit(params: {
  organizationId?: string | null;
  userId?: string | null;
  action: string;
  resource: string;
  resourceId?: string | null;
  ipAddress?: string | null;
  details?: Record<string, unknown>;
}) {
  try {
    await prisma.auditLog.create({
      data: {
        organizationId: params.organizationId ?? null,
        userId: params.userId ?? null,
        action: params.action,
        resource: params.resource,
        resourceId: params.resourceId ?? null,
        ipAddress: params.ipAddress ?? null,
        details: (params.details ?? {}) as Prisma.InputJsonValue,
      },
    });
  } catch (err) {
    console.error("[AuditLog] Failed to write audit log:", err);
  }
}

export async function createNotification(params: {
  organizationId?: string | null;
  userId?: string | null;
  title: string;
  message: string;
  category?: string;
  actionUrl?: string;
}) {
  try {
    await prisma.notification.create({
      data: {
        organizationId: params.organizationId ?? null,
        userId: params.userId ?? null,
        title: params.title,
        message: params.message,
        category: params.category ?? "SYSTEM",
        actionUrl: params.actionUrl ?? null,
      },
    });
  } catch (err) {
    console.error("[Notification] Failed to create notification:", err);
  }
}
