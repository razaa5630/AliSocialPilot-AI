"use client";

import React, { useEffect, useState } from "react";
import { ShieldCheck } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, PageHeader } from "@/components/ui/primitives";

interface MeUser {
  id: string;
  email: string;
  name: string;
  role: string;
  status: string;
  memberships: Array<{
    organization: { id: string; orgCode: string; name: string; status: string };
  }>;
}

export default function ClientAccountSettingsPage() {
  const [user, setUser] = useState<MeUser | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setUser(d.user || null))
      .catch(() => null);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Account Settings"
        description="Your private organization workspace details, role permissions, and security isolation."
      />

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Profile & Organization Access</h2>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          {user ? (
            <>
              <p><strong>Name:</strong> {user.name}</p>
              <p><strong>Email:</strong> {user.email}</p>
              <p><strong>Role:</strong> <Badge variant="info">{user.role.replace(/_/g, " ")}</Badge></p>
              <p><strong>Status:</strong> <Badge variant="success">{user.status}</Badge></p>
              <div className="pt-2">
                <p className="mb-2 font-semibold">Assigned Private Workspace:</p>
                {user.memberships.map((m) => (
                  <div key={m.organization.id} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3">
                    <span className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-emerald-500" />
                      {m.organization.name} ({m.organization.orgCode})
                    </span>
                    <Badge variant="success">{m.organization.status}</Badge>
                  </div>
                ))}
              </div>
              <p className="text-[var(--muted-foreground)] pt-2">
                To reset your password or modify workspace services, please contact your AliSocialPilot Agency Administrator.
              </p>
            </>
          ) : (
            <p className="text-[var(--muted-foreground)]">Loading account details...</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
