"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Plus, Trash2, ExternalLink, PauseCircle, PlayCircle, ShieldOff } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  PageHeader,
  Textarea,
} from "@/components/ui/primitives";

interface ClientRow {
  id: string;
  orgCode: string;
  name: string;
  status: "ACTIVE" | "INACTIVE" | "SUSPENDED";
  requireApproval: boolean;
  clientProfile: {
    businessName: string;
    clientName: string;
    email: string;
    businessCategory: string;
    timezone: string;
  } | null;
  _count: {
    socialAccounts: number;
    posts: number;
    approvalRequests: number;
  };
}

export default function ClientsManagementPage() {
  const [clients, setClients] = useState<ClientRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    businessName: "",
    clientName: "",
    email: "",
    password: "",
    phone: "",
    businessCategory: "E-Commerce",
    website: "",
    businessLocation: "",
    targetAudience: "",
    preferredLanguage: "English",
    timezone: "UTC",
    brandDescription: "",
    assignedServices: "AI Content Studio, Automated Publishing, Weekly PDF Reports",
  });
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/clients");
    const data = await res.json();
    setClients(data.clients || []);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/clients")
      .then((res) => res.json())
      .then((data) => {
        if (active) setClients(data.clients || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const createClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        assignedServices: form.assignedServices
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed to create client");
      return;
    }
    setShowForm(false);
    setMsg(`Client created with Workspace ID ${data.client.orgCode}`);
    load();
  };

  const setStatus = async (id: string, status: "ACTIVE" | "INACTIVE" | "SUSPENDED") => {
    await fetch(`/api/clients/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SET_STATUS", status }),
    });
    load();
  };

  const deleteClient = async (id: string, name: string) => {
    if (!confirm(`Permanently delete client "${name}" and their entire isolated workspace?`)) return;
    await fetch(`/api/clients/${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Clients Management"
        description="Manually provision private client organizations, login credentials, services, and workspace isolation."
        actions={
          <Button onClick={() => setShowForm((v) => !v)}>
            <Plus className="h-4 w-4" /> {showForm ? "Close Form" : "Add New Client"}
          </Button>
        }
      />

      {msg && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-400">
          {msg}
        </div>
      )}

      {showForm && (
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Provision New Client Workspace</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={createClient} className="grid gap-3 md:grid-cols-3">
              <Input
                required
                placeholder="Business Name *"
                value={form.businessName}
                onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              />
              <Input
                required
                placeholder="Client Contact Name *"
                value={form.clientName}
                onChange={(e) => setForm({ ...form, clientName: e.target.value })}
              />
              <Input
                required
                type="email"
                placeholder="Client Login Email *"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
              />
              <Input
                required
                type="password"
                minLength={8}
                placeholder="Initial Password (min 8 chars) *"
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
              />
              <Input
                required
                placeholder="Business Category *"
                value={form.businessCategory}
                onChange={(e) => setForm({ ...form, businessCategory: e.target.value })}
              />
              <Input
                placeholder="Phone"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
              />
              <Input
                placeholder="Website"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
              />
              <Input
                placeholder="Location (e.g. Austin, TX)"
                value={form.businessLocation}
                onChange={(e) => setForm({ ...form, businessLocation: e.target.value })}
              />
              <Input
                placeholder="Timezone (e.g. America/New_York)"
                value={form.timezone}
                onChange={(e) => setForm({ ...form, timezone: e.target.value })}
              />
              <Input
                className="md:col-span-2"
                placeholder="Target Audience"
                value={form.targetAudience}
                onChange={(e) => setForm({ ...form, targetAudience: e.target.value })}
              />
              <Input
                placeholder="Preferred Language"
                value={form.preferredLanguage}
                onChange={(e) => setForm({ ...form, preferredLanguage: e.target.value })}
              />
              <Input
                className="md:col-span-3"
                placeholder="Assigned Services (comma-separated)"
                value={form.assignedServices}
                onChange={(e) => setForm({ ...form, assignedServices: e.target.value })}
              />
              <Textarea
                className="md:col-span-3"
                rows={2}
                placeholder="Brand Description"
                value={form.brandDescription}
                onChange={(e) => setForm({ ...form, brandDescription: e.target.value })}
              />
              <div className="md:col-span-3 flex justify-end">
                <Button type="submit">Create Client & Generate Workspace</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        {clients.map((c) => (
          <Card key={c.id}>
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold">{c.name}</h3>
                  <Badge variant="info">{c.orgCode}</Badge>
                  <Badge
                    variant={
                      c.status === "ACTIVE"
                        ? "success"
                        : c.status === "SUSPENDED"
                        ? "danger"
                        : "warning"
                    }
                  >
                    {c.status}
                  </Badge>
                </div>
                <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                  {c.clientProfile?.clientName} • {c.clientProfile?.email} •{" "}
                  {c.clientProfile?.businessCategory}
                </p>
              </div>
              <Link href={`/admin/clients/${c.id}`}>
                <Button size="sm" variant="outline">
                  Manage <ExternalLink className="h-3.5 w-3.5" />
                </Button>
              </Link>
            </CardHeader>
            <CardContent className="flex flex-wrap items-center justify-between gap-3 pt-0 text-xs">
              <div className="flex gap-3 text-[var(--muted-foreground)]">
                <span>{c._count.socialAccounts} Accounts</span>
                <span>{c._count.posts} Posts</span>
                <span>{c._count.approvalRequests} Approvals</span>
              </div>
              <div className="flex gap-1.5">
                {c.status !== "ACTIVE" ? (
                  <Button size="sm" variant="outline" onClick={() => setStatus(c.id, "ACTIVE")}>
                    <PlayCircle className="h-3.5 w-3.5 text-emerald-500" /> Activate
                  </Button>
                ) : (
                  <Button size="sm" variant="outline" onClick={() => setStatus(c.id, "INACTIVE")}>
                    <PauseCircle className="h-3.5 w-3.5 text-amber-500" /> Deactivate
                  </Button>
                )}
                <Button size="sm" variant="outline" onClick={() => setStatus(c.id, "SUSPENDED")}>
                  <ShieldOff className="h-3.5 w-3.5 text-rose-500" /> Suspend
                </Button>
                <Button size="sm" variant="ghost" onClick={() => deleteClient(c.id, c.name)}>
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
