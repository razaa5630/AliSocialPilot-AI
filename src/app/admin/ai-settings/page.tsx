"use client";

import React, { useCallback, useEffect, useState } from "react";
import { KeyRound, Save, AlertTriangle } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  PageHeader,
  Select,
} from "@/components/ui/primitives";

interface AIProviderRow {
  id: string;
  providerType: string;
  displayName: string;
  isEnabled: boolean;
  hasApiKey: boolean;
  defaultModel: string | null;
  fallbackModel: string | null;
  monthlyLimit: number | null;
  requestsCount: number;
  errorCount: number;
  lastError: string | null;
  models: Array<{ id: string; modelId: string; isFreeTier: boolean }>;
}

export default function AdminAISettingsPage() {
  const [providers, setProviders] = useState<AIProviderRow[]>([]);
  const [keys, setKeys] = useState<Record<string, string>>({});
  const [models, setModels] = useState<Record<string, { def: string; fall: string }>>({});
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/ai/providers");
    const data = await res.json();
    const list = (data.providers || []) as AIProviderRow[];
    setProviders(list);
    const mMap: Record<string, { def: string; fall: string }> = {};
    list.forEach((p) => {
      mMap[p.id] = { def: p.defaultModel || "", fall: p.fallbackModel || "" };
    });
    setModels(mMap);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/ai/providers")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const list = (data.providers || []) as AIProviderRow[];
        setProviders(list);
        const mMap: Record<string, { def: string; fall: string }> = {};
        list.forEach((p) => {
          mMap[p.id] = { def: p.defaultModel || "", fall: p.fallbackModel || "" };
        });
        setModels(mMap);
      });
    return () => {
      active = false;
    };
  }, []);

  const saveProvider = async (p: AIProviderRow, toggleEnable?: boolean) => {
    setMsg("");
    const res = await fetch("/api/ai/providers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: p.id,
        isEnabled: toggleEnable !== undefined ? toggleEnable : p.isEnabled,
        apiKey: keys[p.id] || undefined,
        defaultModel: models[p.id]?.def || undefined,
        fallbackModel: models[p.id]?.fall || undefined,
      }),
    });
    if (res.ok) {
      setKeys((prev) => ({ ...prev, [p.id]: "" }));
      setMsg(`${p.displayName} settings saved (API key encrypted server-side).`);
      load();
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI API Settings & Provider Management"
        description="Configure Google Gemini, Groq, Hugging Face, and OpenRouter. Keys are encrypted with AES-256-GCM and never exposed to clients."
      />

      {msg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-500">
          {msg}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {providers.map((p) => (
          <Card key={p.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-indigo-500" />
                  <h3 className="text-sm font-semibold">{p.displayName}</h3>
                  <Badge variant={p.isEnabled ? "success" : "default"}>
                    {p.isEnabled ? "Enabled" : "Disabled"}
                  </Badge>
                  {p.hasApiKey && <Badge variant="info">Key Stored</Badge>}
                </div>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  Requests: {p.requestsCount} • Errors: {p.errorCount} • Limit:{" "}
                  {p.monthlyLimit?.toLocaleString() || "Unlimited"}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => saveProvider(p, !p.isEnabled)}>
                {p.isEnabled ? "Disable" : "Enable"}
              </Button>
            </CardHeader>
            <CardContent className="space-y-3">
              <Input
                type="password"
                placeholder={p.hasApiKey ? "Enter new API key to replace existing..." : "Paste API key..."}
                value={keys[p.id] || ""}
                onChange={(e) => setKeys((prev) => ({ ...prev, [p.id]: e.target.value }))}
              />

              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Default Model</label>
                  <Select
                    value={models[p.id]?.def || ""}
                    onChange={(e) =>
                      setModels((prev) => ({
                        ...prev,
                        [p.id]: { ...prev[p.id], def: e.target.value },
                      }))
                    }
                  >
                    {p.models.map((m) => (
                      <option key={m.id} value={m.modelId}>
                        {m.modelId} {m.isFreeTier ? "(Free Tier)" : ""}
                      </option>
                    ))}
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--muted-foreground)]">Fallback Model</label>
                  <Select
                    value={models[p.id]?.fall || ""}
                    onChange={(e) =>
                      setModels((prev) => ({
                        ...prev,
                        [p.id]: { ...prev[p.id], fall: e.target.value },
                      }))
                    }
                  >
                    {p.models.map((m) => (
                      <option key={m.id} value={m.modelId}>
                        {m.modelId}
                      </option>
                    ))}
                  </Select>
                </div>
              </div>

              {p.lastError && (
                <div className="flex items-start gap-2 rounded-lg border border-rose-500/30 bg-rose-500/10 p-2 text-[11px] text-rose-400">
                  <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <span className="truncate">{p.lastError}</span>
                </div>
              )}

              <Button size="sm" onClick={() => saveProvider(p)} className="w-full">
                <Save className="h-3.5 w-3.5" /> Save Provider Config
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
