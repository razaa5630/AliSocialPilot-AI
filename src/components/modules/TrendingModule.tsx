"use client";

import React, { useCallback, useEffect, useState } from "react";
import { TrendingUp, Search } from "lucide-react";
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

interface TrendRow {
  id: string;
  platform: string;
  industry: string;
  country: string;
  language: string;
  title: string;
  summary: string;
  hashtags: string[];
  relevanceScore: number;
  metricsNote: string | null;
  isDemo: boolean;
}

export function TrendingModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [trends, setTrends] = useState<TrendRow[]>([]);
  const [notice, setNotice] = useState("");
  const [platform, setPlatform] = useState("INSTAGRAM");
  const [industry, setIndustry] = useState("Health & Fitness");
  const [country, setCountry] = useState("United States");
  const [keyword, setKeyword] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    const res = await fetch(`/api/trending${q}`);
    const data = await res.json();
    setTrends(data.trends || []);
    setNotice(data.dataNotice || "");
  }, [isAdmin, selectedOrgId]);

  useEffect(() => {
    let active = true;
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    fetch(`/api/trending${q}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setTrends(data.trends || []);
        setNotice(data.dataNotice || "");
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId]);

  const discover = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      await fetch("/api/trending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: isAdmin ? selectedOrgId : undefined,
          platform,
          industry,
          country,
          keyword,
        }),
      });
      load();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Trending & Discovery Center"
        description="Discover industry topics, viral content angles, and hashtags tailored to your client niche."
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

      {notice && (
        <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500">
          {notice}
        </div>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Research Industry Trends</h2>
        </CardHeader>
        <CardContent>
          <form onSubmit={discover} className="grid gap-3 md:grid-cols-5">
            <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
              <option value="INSTAGRAM">Instagram</option>
              <option value="TIKTOK">TikTok</option>
              <option value="YOUTUBE">YouTube</option>
              <option value="LINKEDIN">LinkedIn</option>
              <option value="X">X (Twitter)</option>
            </Select>
            <Input
              value={industry}
              onChange={(e) => setIndustry(e.target.value)}
              placeholder="Industry"
            />
            <Input
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              placeholder="Country"
            />
            <Input
              value={keyword}
              onChange={(e) => setKeyword(e.target.value)}
              placeholder="Keyword / Hashtag"
            />
            <Button type="submit" disabled={loading}>
              <Search className="h-4 w-4" />
              {loading ? "Researching..." : "Discover Trends"}
            </Button>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {trends.map((t) => (
          <Card key={t.id}>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-indigo-500" />
                  <h3 className="text-sm font-semibold">{t.title}</h3>
                </div>
                <div className="flex gap-1.5">
                  <Badge variant="info">{t.platform}</Badge>
                  <Badge variant="success">{t.relevanceScore}% Match</Badge>
                  {t.isDemo && <Badge variant="demo">AI Research</Badge>}
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="whitespace-pre-wrap text-xs text-[var(--muted-foreground)]">{t.summary}</p>
              <div className="flex flex-wrap gap-1.5">
                {t.hashtags.map((h) => (
                  <Badge key={h}>{h}</Badge>
                ))}
              </div>
              {t.metricsNote && (
                <p className="text-[11px] text-amber-500">{t.metricsNote}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
