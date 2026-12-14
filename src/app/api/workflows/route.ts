import { NextRequest, NextResponse } from "next/server";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { executeAutomationWorkflow } from "@/lib/workflows/engine";

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const workflows = await prisma.automationWorkflow.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { workflowType: "asc" },
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
      executions: { orderBy: { startedAt: "desc" }, take: 5 },
    },
  });

  return NextResponse.json({ workflows });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const body = await req.json();
  const workflowId = body?.workflowId as string;
  if (!workflowId) return NextResponse.json({ error: "workflowId required" }, { status: 400 });

  const execution = await executeAutomationWorkflow(workflowId, "MANUAL_ADMIN");
  return NextResponse.json({ execution }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { ctx, error } = await withAuth(req, { allowedRoles: ["SUPER_ADMIN"] });
  if (error || !ctx) return error!;

  const body = await req.json();
  const id = body?.id as string;
  if (!id) return NextResponse.json({ error: "id required" }, { status: 400 });

  const updated = await prisma.automationWorkflow.update({
    where: { id },
    data: {
      ...(typeof body.isEnabled === "boolean" ? { isEnabled: body.isEnabled } : {}),
      ...(body.cronSchedule !== undefined ? { cronSchedule: body.cronSchedule } : {}),
      ...(body.n8nWebhookUrl !== undefined ? { n8nWebhookUrl: body.n8nWebhookUrl || null } : {}),
    },
  });

  return NextResponse.json({ workflow: updated });
}
