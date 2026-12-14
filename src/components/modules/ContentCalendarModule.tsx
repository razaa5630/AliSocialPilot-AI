"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Calendar as CalIcon, Trash2, Clock } from "lucide-react";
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

interface CalendarEntry {
  id: string;
  title: string;
  platform: string;
  scheduledDate: string;
  timezone: string;
  status: string;
  organization?: { name: string; orgCode: string };
}

export function ContentCalendarModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [entries, setEntries] = useState<CalendarEntry[]>([]);
  const [view, setView] = useState<"MONTH" | "WEEK" | "DAY" | "LIST">("LIST");
  const [platformFilter, setPlatformFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newPlatform, setNewPlatform] = useState("INSTAGRAM");
  const [newDate, setNewDate] = useState("");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (isAdmin && selectedOrgId) params.set("organizationId", selectedOrgId);
    if (platformFilter) params.set("platform", platformFilter);
    if (statusFilter) params.set("status", statusFilter);
    const res = await fetch(`/api/calendar?${params.toString()}`);
    const data = await res.json();
    setEntries(data.entries || []);
  }, [isAdmin, selectedOrgId, platformFilter, statusFilter]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (isAdmin && selectedOrgId) params.set("organizationId", selectedOrgId);
    if (platformFilter) params.set("platform", platformFilter);
    if (statusFilter) params.set("status", statusFilter);
    fetch(`/api/calendar?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (active) setEntries(data.entries || []);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId, platformFilter, statusFilter]);

  const addEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle || !newDate) return;
    await fetch("/api/calendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: isAdmin ? selectedOrgId : undefined,
        title: newTitle,
        platform: newPlatform,
        scheduledDate: newDate,
      }),
    });
    setNewTitle("");
    setNewDate("");
    load();
  };

  const reschedule = async (id: string, nextDate: string) => {
    await fetch("/api/calendar", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, scheduledDate: nextDate }),
    });
    load();
  };

  const removeEntry = async (id: string) => {
    await fetch(`/api/calendar?id=${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Content Calendar"
        description="Timezone-aware content scheduling with Monthly, Weekly, Daily, and List views."
        actions={
          <div className="flex flex-wrap gap-2">
            {isAdmin && clients.length > 0 && (
              <Select
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="w-48"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
            {(["MONTH", "WEEK", "DAY", "LIST"] as const).map((v) => (
              <Button
                key={v}
                size="sm"
                variant={view === v ? "primary" : "outline"}
                onClick={() => setView(v)}
              >
                {v}
              </Button>
            ))}
          </div>
        }
      />

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Quick Schedule & Filters</h2>
        </CardHeader>
        <CardContent className="grid gap-3 md:grid-cols-5">
          <Input
            placeholder="Post title..."
            value={newTitle}
            onChange={(e) => setNewTitle(e.target.value)}
          />
          <Select value={newPlatform} onChange={(e) => setNewPlatform(e.target.value)}>
            <option value="INSTAGRAM">Instagram</option>
            <option value="FACEBOOK">Facebook</option>
            <option value="LINKEDIN">LinkedIn</option>
            <option value="TIKTOK">TikTok</option>
            <option value="YOUTUBE">YouTube</option>
            <option value="X">X (Twitter)</option>
          </Select>
          <Input
            type="datetime-local"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
          />
          <Button onClick={addEntry}>
            <CalIcon className="h-4 w-4" /> Add Slot
          </Button>
          <div className="flex gap-2">
            <Select value={platformFilter} onChange={(e) => setPlatformFilter(e.target.value)}>
              <option value="">All Platforms</option>
              <option value="INSTAGRAM">Instagram</option>
              <option value="LINKEDIN">LinkedIn</option>
              <option value="YOUTUBE">YouTube</option>
              <option value="X">X</option>
            </Select>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
              <option value="">All Status</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="PENDING_APPROVAL">Pending Approval</option>
              <option value="PUBLISHED">Published</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">
            {view} Schedule ({entries.length} items)
          </h2>
        </CardHeader>
        <CardContent className="space-y-3">
          {entries.length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">No scheduled posts match your filters.</p>
          ) : (
            entries.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border)] p-3.5 sm:flex-row sm:items-center"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-sm">{entry.title}</span>
                    <Badge variant="info">{entry.platform}</Badge>
                    <Badge variant={entry.status === "PUBLISHED" ? "success" : "warning"}>
                      {entry.status}
                    </Badge>
                  </div>
                  <p className="mt-1 flex items-center gap-1.5 text-xs text-[var(--muted-foreground)]">
                    <Clock className="h-3.5 w-3.5" />
                    {new Date(entry.scheduledDate).toLocaleString()} ({entry.timezone})
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    type="datetime-local"
                    className="w-48 text-xs"
                    onChange={(e) => {
                      if (e.target.value) reschedule(entry.id, e.target.value);
                    }}
                  />
                  <Button size="sm" variant="ghost" onClick={() => removeEntry(entry.id)}>
                    <Trash2 className="h-4 w-4 text-rose-500" />
                  </Button>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
