"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Target, Plus, Trash2 } from "lucide-react";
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
import { useClients } from "./useClients";

interface CompetitorRow {
  id: string;
  name: string;
  platform: string;
  handle: string;
  industry: string | null;
  insights: Array<{
    id: string;
    postingFrequency: string | null;
    topFormats: string[];
    contentGaps: string[];
    recommendations: string[];
    availabilityNote: string;
  }>;
}

export function CompetitorsModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [competitors, setCompetitors] = useState<CompetitorRow[]>([]);
  const [name, setName] = useState("");
  const [platform, setPlatform] = useState("INSTAGRAM");
  const [handle, setHandle] = useState("");
  const [industry, setIndustry] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    const res = await fetch(`/api/competitors${q}`);
    const data = await res.json();
    setCompetitors(data.competitors || []);
  }, [isAdmin, selectedOrgId]);

  useEffect(() => {
    let active = true;
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    fetch(`/api/competitors${q}`)
      .then((res) => res.json())
      .then((data) => {
        if (active) setCompetitors(data.competitors || []);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId]);

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch("/api/competitors", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: isAdmin ? selectedOrgId : undefined,
          name,
          platform,
          handle,
          industry,
        }),
      });
      setName("");
      setHandle("");
      load();
    } finally {
      setLoading(false);
    }
  };

  const remove = async (id: string) => {
    await fetch(`/api/competitors?id=${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Competitor Analysis"
        description="Track competitor profiles, identify content gaps, and generate weekly strategic recommendations."
        actions={
          isAdmin && clients.length > 0 ? (
            <Select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="w-56"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          ) : null
        }
      />

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Add Competitor Profile</h2>
        </CardHeader>
        <CardContent>
          <form onSubmit={add} className="grid gap-3 md:grid-cols-5">
            <Input
              required
              placeholder="Competitor Name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
            <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
              <option value="INSTAGRAM">Instagram</option>
              <option value="TIKTOK">TikTok</option>
              <option value="LINKEDIN">LinkedIn</option>
              <option value="YOUTUBE">YouTube</option>
              <option value="X">X (Twitter)</option>
            </Select>
            <Input
              required
              placeholder="@handle"
              value={handle}
              onChange={(e) => setHandle(e.target.value)}
            />
            <Input
              placeholder="Industry"
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
            />
            <Button type="submit" disabled={loading}>
              <Plus className="h-4 w-4" />
              {loading ? "Analyzing..." : "Add & Analyze"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {competitors.map((comp) => {
          const ins = comp.insights[0];
          return (
            <Card key={comp.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <Target className="h-4 w-4 text-indigo-500" />
                  <div>
                    <h3 className="text-sm font-semibold">{comp.name}</h3>
                    <p className="text-xs text-[var(--muted-foreground)]">
                      {comp.handle} • {comp.platform}
                    </p>
                  </div>
                </div>
                <Button size="sm" variant="ghost" onClick={() => remove(comp.id)}>
                  <Trash2 className="h-4 w-4 text-rose-500" />
                </Button>
              </CardHeader>
              {ins && (
                <CardContent className="space-y-3 text-xs">
                  <p>
                    <span className="font-semibold">Cadence:</span> {ins.postingFrequency}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {ins.contentGaps.map((g) => (
                      <Badge key={g} variant="warning">
                        Gap: {g}
                      </Badge>
                    ))}
                  </div>
                  <p className="whitespace-pre-wrap text-[var(--muted-foreground)]">
                    {ins.recommendations[0]}
                  </p>
                  <p className="text-[11px] text-amber-500">{ins.availabilityNote}</p>
                </CardContent>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
