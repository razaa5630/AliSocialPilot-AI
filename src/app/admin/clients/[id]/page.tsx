"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { KeyRound, Mail, Save } from "lucide-react";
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

interface ClientDetail {
  id: string;
  orgCode: string;
  name: string;
  status: string;
  requireApproval: boolean;
  clientProfile: {
    businessName: string;
    clientName: string;
    email: string;
    phone: string | null;
    businessCategory: string;
    website: string | null;
    businessLocation: string | null;
    targetAudience: string | null;
    preferredLanguage: string;
    timezone: string;
    brandDescription: string | null;
    invitedAt: string | null;
  } | null;
  services: Array<{ id: string; serviceName: string; enabled: boolean }>;
  socialAccounts: Array<{ id: string; platform: string; handle: string; connectionStatus: string }>;
  auditLogs: Array<{ id: string; action: string; resource: string; createdAt: string }>;
}

export default function ClientDetailPage() {
  const params = useParams<{ id: string }>();
  const [client, setClient] = useState<ClientDetail | null>(null);
  const [newPassword, setNewPassword] = useState("");
  const [servicesInput, setServicesInput] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const res = await fetch(`/api/clients/${params.id}`);
    const data = await res.json();
    if (data.client) {
      setClient(data.client);
      setServicesInput(
        (data.client.services || []).map((s: { serviceName: string }) => s.serviceName).join(", ")
      );
    }
  }, [params.id]);

  useEffect(() => {
    let active = true;
    fetch(`/api/clients/${params.id}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active || !data.client) return;
        setClient(data.client);
        setServicesInput(
          (data.client.services || []).map((s: { serviceName: string }) => s.serviceName).join(", ")
        );
      });
    return () => {
      active = false;
    };
  }, [params.id]);

  const patchClient = async (payload: Record<string, unknown>, successMsg: string) => {
    const res = await fetch(`/api/clients/${params.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      setMsg(successMsg);
      load();
    }
  };

  if (!client) {
    return <p className="text-sm text-[var(--muted-foreground)]">Loading client workspace...</p>;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${client.name} (${client.orgCode})`}
        description="Edit client details, reset credentials, assign services, configure approval permissions, and inspect activity."
        actions={
          <div className="flex gap-2">
            <Badge variant={client.status === "ACTIVE" ? "success" : "danger"}>{client.status}</Badge>
            <Button
              size="sm"
              variant="outline"
              onClick={() => patchClient({ action: "SEND_INVITATION" }, "Invitation logged.")}
            >
              <Mail className="h-3.5 w-3.5" /> Send Invitation
            </Button>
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
            <h2 className="text-sm font-semibold">Client Profile & Approval Policy</h2>
          </CardHeader>
          <CardContent className="space-y-3 text-xs">
            <p><strong>Owner:</strong> {client.clientProfile?.clientName} ({client.clientProfile?.email})</p>
            <p><strong>Category:</strong> {client.clientProfile?.businessCategory}</p>
            <p><strong>Location:</strong> {client.clientProfile?.businessLocation || "—"}</p>
            <p><strong>Timezone:</strong> {client.clientProfile?.timezone}</p>
            <p><strong>Target Audience:</strong> {client.clientProfile?.targetAudience || "—"}</p>
            <Textarea readOnly rows={3} value={client.clientProfile?.brandDescription || ""} />
            <div className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3">
              <span>Require Client Approval Before Publishing</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  patchClient(
                    { requireApproval: !client.requireApproval },
                    "Approval requirement updated."
                  )
                }
              >
                {client.requireApproval ? "Required (Click to Disable)" : "Optional (Click to Require)"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Credentials & Assigned Services</h2>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex gap-2">
              <Input
                type="password"
                placeholder="New client password (min 8 chars)"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
              />
              <Button
                variant="outline"
                onClick={() => {
                  if (newPassword.length >= 8) {
                    patchClient({ action: "RESET_PASSWORD", newPassword }, "Password reset.");
                    setNewPassword("");
                  }
                }}
              >
                <KeyRound className="h-4 w-4" /> Reset Password
              </Button>
            </div>

            <div className="space-y-2">
              <label className="block text-xs text-[var(--muted-foreground)]">
                Assigned Services (comma-separated)
              </label>
              <Input
                value={servicesInput}
                onChange={(e) => setServicesInput(e.target.value)}
              />
              <Button
                size="sm"
                onClick={() =>
                  patchClient(
                    {
                      action: "UPDATE_SERVICES",
                      services: servicesInput.split(",").map((s) => s.trim()).filter(Boolean),
                    },
                    "Services updated."
                  )
                }
              >
                <Save className="h-3.5 w-3.5" /> Save Services
              </Button>
            </div>

            <div>
              <p className="mb-2 text-xs font-semibold">Connected Social Accounts ({client.socialAccounts.length})</p>
              <div className="flex flex-wrap gap-2">
                {client.socialAccounts.map((a) => (
                  <Badge key={a.id} variant="info">
                    {a.platform} • {a.handle}
                  </Badge>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Recent Client Audit Activity</h2>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {client.auditLogs.map((log) => (
            <div key={log.id} className="flex justify-between rounded-lg border border-[var(--border)] px-3 py-2">
              <span><strong>{log.action}</strong> • {log.resource}</span>
              <span className="text-[var(--muted-foreground)]">{new Date(log.createdAt).toLocaleString()}</span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
