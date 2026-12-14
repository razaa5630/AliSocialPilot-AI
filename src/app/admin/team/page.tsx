"use client";

import React, { useCallback, useEffect, useState } from "react";
import { UserPlus, Shield } from "lucide-react";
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
import { useClients } from "@/components/modules/useClients";

interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: string;
  status: string;
  memberships: Array<{ organization: { id: string; name: string; orgCode: string } }>;
}

export default function AdminTeamPage() {
  const { clients } = useClients(true);
  const [members, setMembers] = useState<TeamMember[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState("AGENCY_TEAM_MEMBER");
  const [orgId, setOrgId] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch("/api/team");
    const data = await res.json();
    setMembers(data.members || []);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/team")
      .then((res) => res.json())
      .then((data) => {
        if (active) setMembers(data.members || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const createMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/team", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name,
        email,
        password,
        role,
        organizationIds: orgId ? [orgId] : [],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || "Failed to add member");
      return;
    }
    setName("");
    setEmail("");
    setPassword("");
    setMsg("Team member created.");
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team Management & Permissions"
        description="Add agency team members or client content approvers and assign them to specific client organizations."
      />

      {msg && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-400">
          {msg}
        </div>
      )}

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Add Team Member / Approver</h2>
        </CardHeader>
        <CardContent>
          <form onSubmit={createMember} className="grid gap-3 md:grid-cols-5">
            <Input required placeholder="Full Name" value={name} onChange={(e) => setName(e.target.value)} />
            <Input required type="email" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
            <Input required type="password" minLength={8} placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
            <Select value={role} onChange={(e) => setRole(e.target.value)}>
              <option value="AGENCY_TEAM_MEMBER">Agency Team Member</option>
              <option value="CLIENT_CONTENT_APPROVER">Client Content Approver</option>
              <option value="SUPER_ADMIN">Super Admin</option>
            </Select>
            <div className="flex gap-2">
              <Select value={orgId} onChange={(e) => setOrgId(e.target.value)}>
                <option value="">Assign Client...</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
              <Button type="submit">
                <UserPlus className="h-4 w-4" /> Add
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-2">
        {members.map((m) => (
          <Card key={m.id}>
            <CardContent className="p-4 space-y-2">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-indigo-500" />
                  <span className="font-semibold text-sm">{m.name}</span>
                </div>
                <Badge variant="info">{m.role.replace(/_/g, " ")}</Badge>
              </div>
              <p className="text-xs text-[var(--muted-foreground)]">{m.email}</p>
              <div className="flex flex-wrap gap-1.5">
                {m.memberships.map((mem) => (
                  <Badge key={mem.organization.id}>
                    {mem.organization.name} ({mem.organization.orgCode})
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
