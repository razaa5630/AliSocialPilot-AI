import { Prisma, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { generateWithAI } from "@/lib/ai/gateway";
import { createNotification } from "@/lib/audit";

export async function executeAutomationWorkflow(
  workflowId: string,
  triggerSource = "MANUAL"
) {
  const workflow = await prisma.automationWorkflow.findUnique({
    where: { id: workflowId },
    include: {
      organization: {
        include: { clientProfile: true, brandProfiles: { where: { isDefault: true }, take: 1 } },
      },
    },
  });

  if (!workflow) throw new Error("Workflow not found");

  const execution = await prisma.automationExecution.create({
    data: {
      workflowId: workflow.id,
      organizationId: workflow.organizationId,
      status: TaskStatus.RUNNING,
      triggerSource,
      stepsLog: [{ step: "TRIGGERED", at: new Date().toISOString(), triggerSource }] as Prisma.InputJsonValue,
    },
  });

  const steps: Array<{ step: string; status: string; detail: string; at: string }> = [
    { step: "TRIGGERED", status: "OK", detail: `Source: ${triggerSource}`, at: new Date().toISOString() },
  ];

  try {
    const orgName = workflow.organization?.clientProfile?.businessName || workflow.organization?.name || "All Active Clients";
    const aiRes = await generateWithAI({
      organizationId: workflow.organizationId,
      feature: `WORKFLOW_${workflow.workflowType}`,
      systemPrompt: `You are executing automation workflow "${workflow.name}" for ${orgName}. Summarize concrete outputs.`,
      userPrompt: `Run ${workflow.workflowType} for ${orgName}. Provide concise deliverables.`,
    });

    steps.push({
      step: "AI_PROCESSING",
      status: "OK",
      detail: `Provider: ${aiRes.provider} (${aiRes.model})${aiRes.isDemo ? " [Demo Mode]" : ""}`,
      at: new Date().toISOString(),
    });

    // Optional n8n webhook dispatch
    if (workflow.n8nWebhookUrl) {
      try {
        const hookRes = await fetch(workflow.n8nWebhookUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            workflowId: workflow.id,
            workflowType: workflow.workflowType,
            organizationId: workflow.organizationId,
            executionId: execution.id,
            output: aiRes.content,
          }),
        });
        steps.push({
          step: "N8N_WEBHOOK",
          status: hookRes.ok ? "OK" : "WARN",
          detail: `n8n responded HTTP ${hookRes.status}`,
          at: new Date().toISOString(),
        });
      } catch (hookErr) {
        steps.push({
          step: "N8N_WEBHOOK",
          status: "WARN",
          detail: hookErr instanceof Error ? hookErr.message : "n8n webhook unreachable",
          at: new Date().toISOString(),
        });
      }
    }

    await prisma.automationWorkflow.update({
      where: { id: workflow.id },
      data: { lastRunAt: new Date() },
    });

    const completed = await prisma.automationExecution.update({
      where: { id: execution.id },
      data: {
        status: TaskStatus.COMPLETED,
        stepsLog: steps as Prisma.InputJsonValue,
        resultSummary: aiRes.content.slice(0, 1000),
        completedAt: new Date(),
      },
    });

    await createNotification({
      organizationId: workflow.organizationId,
      title: `${workflow.name} Completed`,
      message: `Execution finished (${aiRes.isDemo ? "Demo AI Mode" : aiRes.provider}).`,
      category: "WORKFLOW",
    });

    return completed;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Workflow execution failed";
    steps.push({ step: "ERROR", status: "FAILED", detail: msg, at: new Date().toISOString() });
    return prisma.automationExecution.update({
      where: { id: execution.id },
      data: {
        status: TaskStatus.FAILED,
        stepsLog: steps as Prisma.InputJsonValue,
        errorMessage: msg,
        completedAt: new Date(),
      },
    });
  }
}
