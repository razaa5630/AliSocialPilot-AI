import { JobStatus, PostStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { decryptSecret } from "@/lib/crypto";
import { PLATFORM_CAPABILITIES } from "./capabilities";
import { createNotification } from "@/lib/audit";

export async function executePublishingJob(jobId: string) {
  const job = await prisma.publishingJob.findUnique({
    where: { id: jobId },
    include: {
      post: true,
      socialAccount: {
        include: {
          oauthConnections: {
            include: { encryptedToken: true },
            orderBy: { createdAt: "desc" },
            take: 1,
          },
        },
      },
    },
  });

  if (!job) throw new Error("Publishing job not found");

  await prisma.publishingJob.update({
    where: { id: job.id },
    data: { status: JobStatus.PROCESSING },
  });

  const cap = PLATFORM_CAPABILITIES[job.platform];
  const captionMap = (job.post.platformCaptions || {}) as Record<string, string>;
  const rawCaption = captionMap[job.platform] || job.post.caption;
  const fullCaption = `${rawCaption}\n\n${job.post.hashtags.join(" ")}`.trim().slice(0, cap.maxCaptionLength);

  // Check if this is a demo account or missing real OAuth token
  const oauthConn = job.socialAccount.oauthConnections[0];
  if (job.socialAccount.isDemo || !oauthConn?.encryptedToken) {
    const manualNotes = `Manual publishing required for ${cap.displayName} (${job.socialAccount.handle}). ${
      job.socialAccount.isDemo
        ? "Account is currently connected in Demo Mode."
        : "No active OAuth access token found."
    } Copy caption (${fullCaption.length} chars) and publish natively in ${cap.displayName}.`;

    await prisma.publishingJob.update({
      where: { id: job.id },
      data: {
        status: JobStatus.FAILED,
        executedAt: new Date(),
        manualRequired: true,
        manualNotes,
        errorMessage: "Official OAuth token not connected — manual publishing instructions generated.",
      },
    });

    await prisma.publishingLog.create({
      data: {
        publishingJobId: job.id,
        level: "WARN",
        message: manualNotes,
        payload: { captionPreview: fullCaption.slice(0, 200), isDemo: job.socialAccount.isDemo } as Prisma.InputJsonValue,
      },
    });

    await prisma.post.update({
      where: { id: job.postId },
      data: { status: PostStatus.FAILED },
    });

    return { ok: false, manualRequired: true, manualNotes };
  }

  // Decrypt OAuth access token server-side
  let accessToken = "";
  try {
    accessToken = decryptSecret({
      ciphertext: oauthConn.encryptedToken.encryptedAccess,
      iv: oauthConn.encryptedToken.iv,
      authTag: oauthConn.encryptedToken.authTag,
    });
  } catch {
    const msg = "Failed to decrypt OAuth token. Reconnect the social account.";
    await prisma.publishingJob.update({
      where: { id: job.id },
      data: { status: JobStatus.FAILED, errorMessage: msg, executedAt: new Date() },
    });
    await prisma.publishingLog.create({
      data: { publishingJobId: job.id, level: "ERROR", message: msg },
    });
    return { ok: false, error: msg };
  }

  // Official Telegram Bot API direct publish when configured
  if (job.platform === "TELEGRAM") {
    try {
      const chatId = job.socialAccount.externalId;
      const tgRes = await fetch(`https://api.telegram.org/bot${accessToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text: fullCaption }),
      });
      const tgData = await tgRes.json();
      if (!tgRes.ok || !tgData.ok) {
        throw new Error(tgData.description || `Telegram HTTP ${tgRes.status}`);
      }

      const externalPostId = String(tgData.result?.message_id || "");
      await prisma.publishingJob.update({
        where: { id: job.id },
        data: {
          status: JobStatus.COMPLETED,
          executedAt: new Date(),
          externalPostId,
        },
      });
      await prisma.publishingLog.create({
        data: {
          publishingJobId: job.id,
          level: "INFO",
          message: "Published to Telegram channel via official Bot API.",
          payload: tgData as Prisma.InputJsonValue,
        },
      });
      await prisma.post.update({
        where: { id: job.postId },
        data: { status: PostStatus.PUBLISHED, publishedAt: new Date() },
      });
      await createNotification({
        organizationId: job.organizationId,
        title: "Post Published to Telegram",
        message: `"${job.post.title}" was published to ${job.socialAccount.accountName}.`,
        category: "PUBLISHING",
      });
      return { ok: true, externalPostId };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Telegram publish failed";
      await prisma.publishingJob.update({
        where: { id: job.id },
        data: { status: JobStatus.FAILED, errorMessage: msg, executedAt: new Date(), retryCount: { increment: 1 } },
      });
      await prisma.publishingLog.create({
        data: { publishingJobId: job.id, level: "ERROR", message: msg },
      });
      return { ok: false, error: msg };
    }
  }

  // For other platforms with OAuth tokens, attempt official endpoint or report unsupported/manual
  const note = `Official ${cap.displayName} API token detected, but media/container upload requires platform-specific app review or webhook worker. Manual fallback instructions attached.`;
  await prisma.publishingJob.update({
    where: { id: job.id },
    data: {
      status: JobStatus.FAILED,
      manualRequired: true,
      manualNotes: note,
      errorMessage: note,
      executedAt: new Date(),
    },
  });
  await prisma.publishingLog.create({
    data: { publishingJobId: job.id, level: "WARN", message: note },
  });
  return { ok: false, manualRequired: true, manualNotes: note };
}
