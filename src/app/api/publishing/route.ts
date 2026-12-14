import { NextRequest, NextResponse } from "next/server";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { executePublishingJob } from "@/lib/social/publisher";

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req);
  if (error || !ctx) return error!;

  const jobs = await prisma.publishingJob.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { createdAt: "desc" },
    take: 50,
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
      post: { select: { id: true, title: true, caption: true, status: true } },
      socialAccount: { select: { accountName: true, handle: true, platform: true, isDemo: true } },
      logs: { orderBy: { createdAt: "desc" }, take: 5 },
    },
  });

  return NextResponse.json({ jobs });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const body = await req.json();
  const jobId = body?.jobId as string;
  if (!jobId) return NextResponse.json({ error: "jobId required" }, { status: 400 });

  const job = await prisma.publishingJob.findUnique({ where: { id: jobId } });
  if (!job) return NextResponse.json({ error: "Job not found" }, { status: 404 });

  orgWhereFilter(ctx, job.organizationId);
  const result = await executePublishingJob(jobId);

  return NextResponse.json({ result });
}
