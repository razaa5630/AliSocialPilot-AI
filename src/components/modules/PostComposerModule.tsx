"use client";

import React, { useEffect, useState } from "react";
import { Send, CalendarClock, CheckCircle2, Save, Sparkles } from "lucide-react";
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

interface AccountOption {
  id: string;
  platform: string;
  accountName: string;
  handle: string;
  isDemo: boolean;
}

export function PostComposerModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [accounts, setAccounts] = useState<AccountOption[]>([]);
  const [selectedAccounts, setSelectedAccounts] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [caption, setCaption] = useState("");
  const [hashtags, setHashtags] = useState("#SocialMedia #Growth");
  const [cta, setCta] = useState("");
  const [scheduledFor, setScheduledFor] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [creativeBrief, setCreativeBrief] = useState("");
  const [creativeOutput, setCreativeOutput] = useState("");
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let active = true;
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    fetch(`/api/social/accounts${q}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        const list = (data.accounts || []) as AccountOption[];
        setAccounts(list);
        setSelectedAccounts(list.map((a) => a.id));
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId]);

  const toggleAccount = (id: string) => {
    setSelectedAccounts((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const submitPost = async (action: "DRAFT" | "SUBMIT_APPROVAL" | "SCHEDULE" | "PUBLISH_NOW") => {
    setLoading(true);
    setStatusMsg("");
    try {
      const targetPlatforms = Array.from(
        new Set(
          accounts
            .filter((a) => selectedAccounts.includes(a.id))
            .map((a) => a.platform)
        )
      );

      const res = await fetch("/api/posts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationId: isAdmin ? selectedOrgId : undefined,
          title: title || "Untitled Post",
          caption,
          hashtags: hashtags
            .split(/\s+/)
            .map((h) => h.trim())
            .filter(Boolean),
          cta,
          socialAccountIds: selectedAccounts,
          targetPlatforms: targetPlatforms.length > 0 ? targetPlatforms : ["INSTAGRAM"],
          action,
          scheduledFor: scheduledFor || undefined,
          timezone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg(data.error || "Failed to save post");
      } else if (action === "PUBLISH_NOW" && data.publishResults?.length) {
        const first = data.publishResults[0];
        setStatusMsg(
          first.ok
            ? `Published! External ID: ${first.externalPostId}`
            : first.manualNotes || first.error || "Publishing requires live OAuth credentials."
        );
      } else {
        setStatusMsg(`Post saved (${action.replace("_", " ")}).`);
      }
    } finally {
      setLoading(false);
    }
  };

  const generateCreative = async () => {
    if (!creativeBrief.trim()) return;
    const res = await fetch("/api/ai/generate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: isAdmin ? selectedOrgId : undefined,
        mode: "CREATIVE_STUDIO",
        platform: "INSTAGRAM",
        topic: creativeBrief,
        saveDraft: false,
      }),
    });
    const data = await res.json();
    setCreativeOutput(data.result?.content || "");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Universal Post Composer & Creative Studio"
        description="Compose multi-platform posts, customize captions, generate AI creative briefs, submit for approval, or schedule."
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

      {statusMsg && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-400">
          {statusMsg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="text-sm font-semibold">Compose Post</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs text-[var(--muted-foreground)]">
                Target Social Accounts
              </label>
              <div className="flex flex-wrap gap-2">
                {accounts.map((acc) => {
                  const active = selectedAccounts.includes(acc.id);
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => toggleAccount(acc.id)}
                      className={`rounded-xl border px-3 py-1.5 text-xs font-medium transition cursor-pointer ${
                        active
                          ? "border-indigo-500 bg-indigo-500/15 text-indigo-400"
                          : "border-[var(--border)] text-[var(--muted-foreground)]"
                      }`}
                    >
                      {acc.platform} • {acc.handle} {acc.isDemo ? "(Demo)" : ""}
                    </button>
                  );
                })}
                {accounts.length === 0 && (
                  <span className="text-xs text-[var(--muted-foreground)]">
                    No accounts connected yet.
                  </span>
                )}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Post Title (Internal)</label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Q1 Product Launch Carousel"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Caption</label>
              <Textarea
                rows={5}
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                placeholder="Write your post caption..."
              />
              <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                {caption.length} characters
              </p>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Hashtags</label>
                <Input value={hashtags} onChange={(e) => setHashtags(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Call to Action (CTA)</label>
                <Input
                  value={cta}
                  onChange={(e) => setCta(e.target.value)}
                  placeholder="Link in bio / Comment 'GUIDE'"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Schedule Date & Time</label>
                <Input
                  type="datetime-local"
                  value={scheduledFor}
                  onChange={(e) => setScheduledFor(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Timezone</label>
                <Select value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                  <option value="UTC">UTC</option>
                  <option value="America/New_York">America/New_York</option>
                  <option value="America/Chicago">America/Chicago</option>
                  <option value="America/Los_Angeles">America/Los_Angeles</option>
                  <option value="Europe/London">Europe/London</option>
                  <option value="Asia/Dubai">Asia/Dubai</option>
                  <option value="Asia/Karachi">Asia/Karachi</option>
                </Select>
              </div>
            </div>

            <div className="flex flex-wrap gap-2 pt-2">
              <Button variant="outline" disabled={loading} onClick={() => submitPost("DRAFT")}>
                <Save className="h-4 w-4" /> Save Draft
              </Button>
              <Button variant="secondary" disabled={loading} onClick={() => submitPost("SUBMIT_APPROVAL")}>
                <CheckCircle2 className="h-4 w-4" /> Submit for Approval
              </Button>
              <Button variant="outline" disabled={loading} onClick={() => submitPost("SCHEDULE")}>
                <CalendarClock className="h-4 w-4" /> Schedule Post
              </Button>
              <Button disabled={loading} onClick={() => submitPost("PUBLISH_NOW")}>
                <Send className="h-4 w-4" /> Publish Immediately
              </Button>
            </div>
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">Live Platform Preview</h2>
            </CardHeader>
            <CardContent>
              <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{title || "Post Preview"}</span>
                  <Badge variant="info">{selectedAccounts.length} channels</Badge>
                </div>
                <p className="whitespace-pre-wrap text-xs leading-relaxed">
                  {caption || "Your formatted caption preview will appear here..."}
                </p>
                {cta && <p className="text-xs font-semibold text-indigo-400">{cta}</p>}
                {hashtags && <p className="text-xs text-sky-400">{hashtags}</p>}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <h2 className="text-sm font-semibold">AI Image / Creative Studio</h2>
            </CardHeader>
            <CardContent className="space-y-3">
              <Textarea
                rows={2}
                value={creativeBrief}
                onChange={(e) => setCreativeBrief(e.target.value)}
                placeholder="Describe graphic, banner, product ad, or thumbnail..."
              />
              <Button size="sm" variant="outline" onClick={generateCreative} className="w-full">
                <Sparkles className="h-3.5 w-3.5" /> Generate Creative Prompt
              </Button>
              {creativeOutput && (
                <Textarea rows={5} value={creativeOutput} readOnly className="text-xs" />
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
