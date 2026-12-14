"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Sparkles, Copy, Check } from "lucide-react";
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

interface DraftRow {
  id: string;
  platform: string;
  contentType: string;
  topic: string;
  language: string;
  tone: string;
  caption: string;
  isDemoAI: boolean;
  createdAt: string;
}

export function AIContentStudioModule({
  isAdmin,
  mode = "CONTENT_STUDIO",
  title = "AI Content Studio",
  subtitle = "Generate brand-aligned captions, headlines, hashtags, CTAs, carousels, and translations.",
}: {
  isAdmin: boolean;
  mode?: "CONTENT_STUDIO" | "CONTENT_REQUEST";
  title?: string;
  subtitle?: string;
}) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [platform, setPlatform] = useState("INSTAGRAM");
  const [contentType, setContentType] = useState("Instagram Post");
  const [language, setLanguage] = useState("English");
  const [tone, setTone] = useState("Professional & Engaging");
  const [topic, setTopic] = useState("");
  const [objective, setObjective] = useState("Brand Awareness & Saves");
  const [loading, setLoading] = useState(false);
  const [output, setOutput] = useState("");
  const [warning, setWarning] = useState("");
  const [drafts, setDrafts] = useState<DraftRow[]>([]);
  const [copied, setCopied] = useState(false);

  const loadDrafts = useCallback(async () => {
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    const res = await fetch(`/api/ai/generate${q}`);
    const data = await res.json();
    setDrafts(data.drafts || []);
  }, [isAdmin, selectedOrgId]);

  useEffect(() => {
    let active = true;
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    fetch(`/api/ai/generate${q}`)
      .then((res) => res.json())
      .then((data) => {
        if (active) setDrafts(data.drafts || []);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setWarning("");
    try {
      const res = await fetch("/api/ai/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: isAdmin ? selectedOrgId : undefined,
          mode,
          platform,
          contentType,
          language,
          tone,
          topic,
          objective,
          saveDraft: true,
        }),
      });
      const data = await res.json();
      if (data.result) {
        setOutput(data.result.content);
        if (data.result.warning) setWarning(data.result.warning);
        loadDrafts();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title={title}
        description={subtitle}
        actions={
          isAdmin && clients.length > 0 ? (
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

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Content Parameters</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Platform</label>
                  <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                    <option value="INSTAGRAM">Instagram</option>
                    <option value="FACEBOOK">Facebook</option>
                    <option value="LINKEDIN">LinkedIn</option>
                    <option value="X">X (Twitter)</option>
                    <option value="THREADS">Threads</option>
                    <option value="YOUTUBE">YouTube Community</option>
                    <option value="PINTEREST">Pinterest</option>
                    <option value="TELEGRAM">Telegram</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Content Type</label>
                  <Select value={contentType} onChange={(e) => setContentType(e.target.value)}>
                    <option>Instagram Post</option>
                    <option>Carousel Post</option>
                    <option>Educational Content</option>
                    <option>Promotional Content</option>
                    <option>Business Update</option>
                    <option>LinkedIn Thought Leadership</option>
                    <option>X Thread</option>
                    <option>Translate Content</option>
                  </Select>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Language</label>
                  <Input value={language} onChange={(e) => setLanguage(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Tone</label>
                  <Input value={tone} onChange={(e) => setTone(e.target.value)} />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Topic / Brief</label>
                <Textarea
                  rows={3}
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Describe the topic, offer, or key message..."
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Marketing Objective</label>
                <Input value={objective} onChange={(e) => setObjective(e.target.value)} />
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                <Sparkles className="h-4 w-4" />
                {loading ? "Generating with Brand Context..." : "Generate & Save to Workspace"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between">
            <h2 className="text-sm font-semibold">Generated Output</h2>
            {output && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => {
                  navigator.clipboard.writeText(output);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? "Copied" : "Copy"}
              </Button>
            )}
          </CardHeader>
          <CardContent className="space-y-3">
            {warning && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500">
                {warning}
              </div>
            )}
            <Textarea
              rows={13}
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              placeholder="Generated headlines, captions, hashtags, and CTAs will appear here..."
            />
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Workspace Content Drafts ({drafts.length})</h2>
        </CardHeader>
        <CardContent className="space-y-3">
          {drafts.map((d) => (
            <div key={d.id} className="rounded-xl border border-[var(--border)] p-3.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-semibold text-sm">{d.topic}</span>
                <Badge variant="info">{d.platform}</Badge>
                <Badge>{d.contentType}</Badge>
                {d.isDemoAI && <Badge variant="demo">Demo AI</Badge>}
              </div>
              <p className="mt-2 whitespace-pre-wrap text-xs text-[var(--muted-foreground)] line-clamp-4">
                {d.caption}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
