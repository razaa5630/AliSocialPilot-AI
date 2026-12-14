"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Sparkles, Save } from "lucide-react";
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
import { useClients } from "./useClients";

interface BrandRow {
  id: string;
  name: string;
  tagline: string | null;
  voiceTone: string;
  primaryColor: string;
  guidelines: string | null;
  keywords: string[];
  completenessScore: number;
}

export function BrandProfileModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [brands, setBrands] = useState<BrandRow[]>([]);
  const [activeId, setActiveId] = useState("");
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [voiceTone, setVoiceTone] = useState("");
  const [guidelines, setGuidelines] = useState("");
  const [keywords, setKeywords] = useState("");
  const [aiAudit, setAiAudit] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    const res = await fetch(`/api/brands${q}`);
    const data = await res.json();
    const list = (data.brands || []) as BrandRow[];
    setBrands(list);
    if (list[0]) {
      setActiveId(list[0].id);
      setName(list[0].name);
      setTagline(list[0].tagline || "");
      setVoiceTone(list[0].voiceTone);
      setGuidelines(list[0].guidelines || "");
      setKeywords(list[0].keywords.join(", "));
    }
  }, [isAdmin, selectedOrgId]);

  useEffect(() => {
    let active = true;
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    fetch(`/api/brands${q}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const list = (data.brands || []) as BrandRow[];
        setBrands(list);
        if (list[0]) {
          setActiveId(list[0].id);
          setName(list[0].name);
          setTagline(list[0].tagline || "");
          setVoiceTone(list[0].voiceTone);
          setGuidelines(list[0].guidelines || "");
          setKeywords(list[0].keywords.join(", "));
        }
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId]);

  const saveBrand = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/brands", {
      method: activeId ? "PATCH" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: activeId || undefined,
        organizationId: isAdmin ? selectedOrgId : undefined,
        name,
        tagline,
        voiceTone,
        guidelines,
        keywords: keywords
          .split(",")
          .map((k) => k.trim())
          .filter(Boolean),
      }),
    });
    if (res.ok) {
      setMsg("Brand profile updated.");
      load();
    }
  };

  const runOptimizer = async () => {
    const res = await fetch("/api/ai/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: isAdmin ? selectedOrgId : undefined,
        mode: "PROFILE_OPTIMIZER",
        platform: "INSTAGRAM",
        topic: `${name} — ${tagline}. Guidelines: ${guidelines}. Keywords: ${keywords}`,
        saveDraft: false,
      }),
    });
    const data = await res.json();
    setAiAudit(data.result?.content || "");
  };

  const score = brands[0]?.completenessScore ?? 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brand Profile & Business Profile Optimizer"
        description="Manage brand guidelines, tone of voice, SEO keywords, and run AI bio & completeness audits."
        actions={
          <div className="flex items-center gap-2">
            <Badge variant={score >= 80 ? "success" : "warning"}>
              Completeness: {score}%
            </Badge>
            {isAdmin && clients.length > 0 && (
              <Select
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="w-52"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
          </div>
        }
      />

      {msg && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-500">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Brand Guidelines</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveBrand} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Brand Name</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Tagline</label>
                <Input value={tagline} onChange={(e) => setTagline(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Voice & Tone</label>
                <Input value={voiceTone} onChange={(e) => setVoiceTone(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">SEO Keywords (comma-separated)</label>
                <Input value={keywords} onChange={(e) => setKeywords(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Brand Guidelines</label>
                <Textarea
                  rows={4}
                  value={guidelines}
                  onChange={(e) => setGuidelines(e.target.value)}
                />
              </div>
              <Button type="submit" className="w-full">
                <Save className="h-4 w-4" /> Save Brand Profile
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="text-sm font-semibold">AI Business Profile Optimizer</h2>
            <Button size="sm" variant="outline" onClick={runOptimizer}>
              <Sparkles className="h-3.5 w-3.5" /> Run Bio & SEO Audit
            </Button>
          </CardHeader>
          <CardContent>
            <Textarea
              rows={13}
              value={aiAudit}
              onChange={(e) => setAiAudit(e.target.value)}
              placeholder="Click 'Run Bio & SEO Audit' to generate bio rewrites, keyword suggestions, CTA improvements, and a completeness checklist..."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
