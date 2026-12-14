import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { AgentType } from "@prisma/client";
import { withAuth, orgWhereFilter } from "@/lib/api-helpers";
import { prisma } from "@/lib/prisma";
import { AGENT_DEFINITIONS, runAIAgentTask } from "@/lib/ai/agents";

const runAgentSchema = z.object({
  organizationId: z.string(),
  agentType: z.enum([
    "CONTENT_RESEARCH",
    "CONTENT_STRATEGY",
    "CAPTION_GENERATION",
    "CREATIVE_GENERATION",
    "REEL_SCRIPT",
    "PUBLISHING",
    "ANALYTICS",
    "PROFILE_OPTIMIZATION",
    "TREND_INTELLIGENCE",
    "SOCIAL_MEDIA_MANAGER",
  ]),
  title: z.string().min(2),
  prompt: z.string().min(2),
  requiresApproval: z.boolean().default(true),
});

export async function GET(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const tasks = await prisma.aIAgentTask.findMany({
    where: orgWhereFilter(ctx),
    orderBy: { createdAt: "desc" },
    take: 40,
    include: {
      organization: { select: { id: true, name: true, orgCode: true } },
    },
  });

  return NextResponse.json({ agents: AGENT_DEFINITIONS, tasks });
}

export async function POST(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const body = await req.json();
  const parsed = runAgentSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid agent task request" }, { status: 400 });
  }

  orgWhereFilter(ctx, parsed.data.organizationId);
  const task = await runAIAgentTask({
    organizationId: parsed.data.organizationId,
    agentType: parsed.data.agentType as AgentType,
    title: parsed.data.title,
    prompt: parsed.data.prompt,
    requiresApproval: parsed.data.requiresApproval,
  });

  return NextResponse.json({ task }, { status: 201 });
}

export async function PATCH(req: NextRequest) {
  const { ctx, error } = await withAuth(req, {
    allowedRoles: ["SUPER_ADMIN", "AGENCY_TEAM_MEMBER"],
  });
  if (error || !ctx) return error!;

  const body = await req.json();
  const taskId = body?.taskId as string;
  if (!taskId) return NextResponse.json({ error: "taskId required" }, { status: 400 });

  const existing = await prisma.aIAgentTask.findUnique({ where: { id: taskId } });
  if (!existing) return NextResponse.json({ error: "Task not found" }, { status: 404 });

  const input = (existing.inputPayload || {}) as { prompt?: string };
  await prisma.aIAgentTask.update({
    where: { id: taskId },
    data: { retryCount: { increment: 1 } },
  });

  const retried = await runAIAgentTask({
    organizationId: existing.organizationId,
    agentType: existing.agentType,
    title: `${existing.title} (Retry)`,
    prompt: input.prompt || existing.title,
    requiresApproval: existing.requiresApproval,
  });

  return NextResponse.json({ task: retried });
}
