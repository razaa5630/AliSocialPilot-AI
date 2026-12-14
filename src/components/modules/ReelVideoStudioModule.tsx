"use client";

import React, { useState } from "react";
import { Video } from "lucide-react";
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

export function ReelVideoStudioModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [platform, setPlatform] = useState("INSTAGRAM");
  const [aspectRatio, setAspectRatio] = useState("9:16");
  const [topic, setTopic] = useState("");
  const [tone, setTone] = useState("Dynamic & Hook-Driven");
  const [output, setOutput] = useState("");
  const [warning, setWarning] = useState("");
  const [loading, setLoading] = useState(false);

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
          mode: "REEL_STUDIO",
          platform,
          contentType: `Reel (${aspectRatio})`,
          tone,
          topic,
          aspectRatio,
          saveDraft: true,
        }),
      });
      const data = await res.json();
      if (data.result) {
        setOutput(data.result.content);
        if (data.result.warning) setWarning(data.result.warning);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Reel & Video Studio"
        description="Generate short-form hooks, video scripts, scene-by-scene prompts, voiceovers, subtitles, and thumbnail prompts."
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
            <h2 className="text-sm font-semibold">Video Production Brief</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleGenerate} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Target Channel</label>
                  <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                    <option value="INSTAGRAM">Instagram Reels</option>
                    <option value="TIKTOK">TikTok</option>
                    <option value="YOUTUBE">YouTube Shorts</option>
                    <option value="FACEBOOK">Facebook Reels</option>
                    <option value="LINKEDIN">LinkedIn Video</option>
                  </Select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Aspect Ratio</label>
                  <Select value={aspectRatio} onChange={(e) => setAspectRatio(e.target.value)}>
                    <option value="9:16">9:16 (Vertical Reels/Shorts/TikTok)</option>
                    <option value="16:9">16:9 (YouTube Landscape)</option>
                    <option value="1:1">1:1 (Square Feed)</option>
                    <option value="4:5">4:5 (Portrait Feed)</option>
                  </Select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Tone & Pacing</label>
                <Input value={tone} onChange={(e) => setTone(e.target.value)} />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">
                  {isAdmin ? "Reel Concept / Client Deliverable" : "Submit Video Creation Request"}
                </label>
                <Textarea
                  rows={4}
                  required
                  value={topic}
                  onChange={(e) => setTopic(e.target.value)}
                  placeholder="Describe the hook, product/service, and call-to-action..."
                />
              </div>

              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="info">Gemini Script Engine</Badge>
                <Badge variant="info">Hugging Face Prompts</Badge>
                <Badge>FFmpeg / TTS Ready</Badge>
              </div>

              <Button type="submit" disabled={loading} className="w-full">
                <Video className="h-4 w-4" />
                {loading ? "Producing Script & Scenes..." : "Generate Reel Script & Scene Prompts"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Script, Voiceover & Scene Breakdown</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {warning && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500">
                {warning}
              </div>
            )}
            <Textarea
              rows={14}
              value={output}
              onChange={(e) => setOutput(e.target.value)}
              placeholder="3-second hook, scene-by-scene prompts, voiceover script, subtitles, and thumbnail prompt will appear here..."
            />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
