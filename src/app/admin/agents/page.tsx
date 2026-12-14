"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bot, Play, RotateCcw } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  PageHeader,
  Select,
  Textarea,
} from "@/components/ui/primitives";
import { useClients } from "@/components/modules/useClients";

interface AgentDef {
  name: string;
  description: string;
}

interface AgentTaskRow {
  id: string;
  agentType: string;
  title: string;
  status: string;
  retryCount: number;
  outputPayload: {
    text?: string;
    provider?: string;
    model?: string;
    isDemo?: boolean;
  } | null;
  organization: { name: string; orgCode: string };
  createdAt: string;
}

export default function AdminAgentsPage() {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(true);
  const [agents, setAgents] = useState<Record<string, AgentDef>>({});
  const [tasks, setTasks] = useState<AgentTaskRow[]>([]);
  const [agentType, setAgentType] = useState("CONTENT_RESEARCH");
  const [title, setTitle] = useState("");
  const [prompt, setPrompt] = useState("");
  const [running, setRunning] = useState(false);

  const load = useCallback(async () => {
    const q = selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    const res = await fetch(`/api/ai/agents${q}`);
    const data = await res.json();
    setAgents(data.agents || {});
    setTasks(data.tasks || []);
  }, [selectedOrgId]);

  useEffect(() => {
    let active = true;
    const q = selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    fetch(`/api/ai/agents${q}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setAgents(data.agents || {});
        setTasks(data.tasks || []);
      });
    return () => {
      active = false;
    };
  }, [selectedOrgId]);

  const runAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrgId) return;
    setRunning(true);
    try {
      await fetch("/api/ai/agents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: selectedOrgId,
          agentType,
          title: title || `${agentType} Task`,
          prompt,
        }),
      });
      setTitle("");
      setPrompt("");
      load();
    } finally {
      setRunning(false);
    }
  };

  const retryTask = async (taskId: string) => {
    await fetch("/api/ai/agents", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ taskId }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Agent System (10 Specialized Agents)"
        description="Execute specialized AI agents inside a selected client's organization context with full execution logs and retries."
        actions={
          clients.length > 0 ? (
            <Select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="w-56"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} ({c.orgCode})
                </option>
              ))}
            </Select>
          ) : null
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <h2 className="text-sm font-semibold">Dispatch AI Agent</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={runAgent} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Select Agent</label>
                <Select value={agentType} onChange={(e) => setAgentType(e.target.value)}>
                  {Object.entries(agents).map(([key, def]) => (
                    <option key={key} value={key}>
                      {def.name}
                    </option>
                  ))}
                </Select>
                {agents[agentType] && (
                  <p className="mt-1.5 text-[11px] text-[var(--muted-foreground)]">
                    {agents[agentType].description}
                  </p>
                )}
              </div>
              <Input
                required
                placeholder="Task Title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
              <Textarea
                required
                rows={4}
                placeholder="Instructions for this agent..."
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
              />
              <Button type="submit" disabled={running} className="w-full">
                <Play className="h-4 w-4" />
                {running ? "Agent Running..." : "Run Agent Task"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="text-sm font-semibold">Agent Execution History ({tasks.length})</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {tasks.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">No agent tasks executed yet.</p>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="rounded-xl border border-[var(--border)] p-3.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Bot className="h-4 w-4 text-indigo-500" />
                      <span className="text-sm font-semibold">{t.title}</span>
                      <Badge variant="info">{t.agentType}</Badge>
                      <Badge variant={t.status === "COMPLETED" ? "success" : "danger"}>
                        {t.status}
                      </Badge>
                      {t.outputPayload?.isDemo && <Badge variant="demo">Demo AI</Badge>}
                    </div>
                    <Button size="sm" variant="ghost" onClick={() => retryTask(t.id)}>
                      <RotateCcw className="h-3.5 w-3.5" /> Retry
                    </Button>
                  </div>
                  {t.outputPayload?.text && (
                    <p className="whitespace-pre-wrap text-xs text-[var(--muted-foreground)]">
                      {t.outputPayload.text}
                    </p>
                  )}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
