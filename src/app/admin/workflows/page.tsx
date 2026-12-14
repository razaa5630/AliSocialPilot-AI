"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Workflow, Play, Save } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  PageHeader,
} from "@/components/ui/primitives";

interface WorkflowRow {
  id: string;
  workflowType: string;
  name: string;
  description: string;
  cronSchedule: string | null;
  n8nWebhookUrl: string | null;
  isEnabled: boolean;
  lastRunAt: string | null;
  executions: Array<{
    id: string;
    status: string;
    triggerSource: string;
    resultSummary: string | null;
    startedAt: string;
  }>;
}

export default function AdminWorkflowsPage() {
  const [workflows, setWorkflows] = useState<WorkflowRow[]>([]);
  const [webhooks, setWebhooks] = useState<Record<string, string>>({});
  const [runningId, setRunningId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/workflows");
    const data = await res.json();
    const list = (data.workflows || []) as WorkflowRow[];
    setWorkflows(list);
    const map: Record<string, string> = {};
    list.forEach((w) => {
      map[w.id] = w.n8nWebhookUrl || "";
    });
    setWebhooks(map);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/workflows")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const list = (data.workflows || []) as WorkflowRow[];
        setWorkflows(list);
        const map: Record<string, string> = {};
        list.forEach((w) => {
          map[w.id] = w.n8nWebhookUrl || "";
        });
        setWebhooks(map);
      });
    return () => {
      active = false;
    };
  }, []);

  const trigger = async (workflowId: string) => {
    setRunningId(workflowId);
    try {
      await fetch("/api/workflows", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ workflowId }),
      });
      load();
    } finally {
      setRunningId(null);
    }
  };

  const saveWorkflow = async (id: string, isEnabled: boolean) => {
    await fetch("/api/workflows", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, isEnabled, n8nWebhookUrl: webhooks[id] || "" }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Automation Workflows & n8n Orchestration"
        description="Configure and trigger Workflows A–F (Daily Research, Weekly Calendar, AI Production, Auto Publishing, Trend Monitoring, Weekly Analytics)."
      />

      <div className="grid gap-4 md:grid-cols-2">
        {workflows.map((wf) => (
          <Card key={wf.id}>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Workflow className="h-4 w-4 text-indigo-500" />
                  <h3 className="text-sm font-semibold">{wf.name}</h3>
                  <Badge variant={wf.isEnabled ? "success" : "default"}>
                    {wf.isEnabled ? "Enabled" : "Paused"}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">{wf.description}</p>
                <p className="mt-1 text-[11px] text-indigo-400">
                  Schedule: {wf.cronSchedule || "Manual"} •{" "}
                  {wf.lastRunAt ? `Last run ${new Date(wf.lastRunAt).toLocaleString()}` : "Never run"}
                </p>
              </div>
              <Button
                size="sm"
                disabled={runningId === wf.id}
                onClick={() => trigger(wf.id)}
              >
                <Play className="h-3.5 w-3.5" /> {runningId === wf.id ? "Running..." : "Run Now"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <div className="flex gap-2">
                <Input
                  placeholder="Optional n8n Webhook URL (https://...)"
                  value={webhooks[wf.id] || ""}
                  onChange={(e) => setWebhooks((p) => ({ ...p, [wf.id]: e.target.value }))}
                />
                <Button size="sm" variant="outline" onClick={() => saveWorkflow(wf.id, wf.isEnabled)}>
                  <Save className="h-3.5 w-3.5" />
                </Button>
                <Button size="sm" variant="outline" onClick={() => saveWorkflow(wf.id, !wf.isEnabled)}>
                  {wf.isEnabled ? "Pause" : "Enable"}
                </Button>
              </div>

              {wf.executions.length > 0 && (
                <div className="space-y-1.5 border-t border-[var(--border)] pt-2">
                  <p className="text-[11px] font-semibold text-[var(--muted-foreground)]">Latest Execution</p>
                  <div className="rounded-lg bg-[var(--muted)]/50 p-2.5 text-xs">
                    <div className="flex justify-between">
                      <Badge variant={wf.executions[0].status === "COMPLETED" ? "success" : "danger"}>
                        {wf.executions[0].status}
                      </Badge>
                      <span className="text-[11px] text-[var(--muted-foreground)]">
                        {new Date(wf.executions[0].startedAt).toLocaleString()}
                      </span>
                    </div>
                    {wf.executions[0].resultSummary && (
                      <p className="mt-1.5 line-clamp-3 text-[11px] text-[var(--muted-foreground)]">
                        {wf.executions[0].resultSummary}
                      </p>
                    )}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
