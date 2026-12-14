import { NextRequest, NextResponse } from "next/server";
import { verifyHmacSignature } from "@/lib/crypto";
import { executeAutomationWorkflow } from "@/lib/workflows/engine";
import { logAudit } from "@/lib/audit";

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get("x-alisocialpilot-signature");
  const secret = process.env.N8N_WEBHOOK_SECRET || "";

  if (!verifyHmacSignature(rawBody, signature, secret)) {
    return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
  }

  try {
    const payload = JSON.parse(rawBody) as { workflowId?: string };
    if (!payload.workflowId) {
      return NextResponse.json({ error: "workflowId required" }, { status: 400 });
    }

    const execution = await executeAutomationWorkflow(payload.workflowId, "N8N_WEBHOOK");
    await logAudit({
      organizationId: execution.organizationId,
      action: "N8N_WEBHOOK_TRIGGERED",
      resource: "AUTOMATION_WORKFLOW",
      resourceId: payload.workflowId,
    });

    return NextResponse.json({ ok: true, executionId: execution.id });
  } catch (err) {
    console.error("[n8n webhook]", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
