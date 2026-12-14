"use client";

import React, { useEffect, useState } from "react";
import { Download, ShieldCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, CardHeader, PageHeader } from "@/components/ui/primitives";

interface AuditRow {
  id: string;
  action: string;
  resource: string;
  ipAddress: string | null;
  createdAt: string;
  user?: { name: string; email: string } | null;
  organization?: { name: string; orgCode: string } | null;
}

export default function AdminSystemSettingsPage() {
  const [auditLogs, setAuditLogs] = useState<AuditRow[]>([]);
  const [security, setSecurity] = useState<Record<string, unknown>>({});

  useEffect(() => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        setAuditLogs(d.auditLogs || []);
        setSecurity(d.securityStatus || {});
      })
      .catch(() => null);
  }, []);

  const exportBackup = async () => {
    const res = await fetch("/api/settings?backup=1");
    const data = await res.json();
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `alisocialpilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="System Settings, Security & Audit Logs"
        description="Inspect platform security controls, export JSON database backups, and review immutable audit logs."
        actions={
          <Button onClick={exportBackup}>
            <Download className="h-4 w-4" /> Export Database Backup (JSON)
          </Button>
        }
      />

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Security Posture</h2>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 text-xs">
          {Object.entries(security).map(([k, v]) => (
            <div key={k} className="flex items-center justify-between rounded-xl border border-[var(--border)] p-3">
              <span className="flex items-center gap-2 font-medium">
                <ShieldCheck className="h-4 w-4 text-emerald-500" />
                {k}
              </span>
              <Badge variant="success">{String(v)}</Badge>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Audit Logs ({auditLogs.length})</h2>
        </CardHeader>
        <CardContent className="space-y-2 text-xs">
          {auditLogs.map((log) => (
            <div
              key={log.id}
              className="flex flex-col justify-between gap-1 rounded-xl border border-[var(--border)] px-3.5 py-2.5 sm:flex-row sm:items-center"
            >
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{log.action}</Badge>
                <span className="font-medium">{log.resource}</span>
                {log.user && <span className="text-[var(--muted-foreground)]">by {log.user.email}</span>}
                {log.organization && <span className="text-[var(--muted-foreground)]">• {log.organization.orgCode}</span>}
              </div>
              <span className="text-[var(--muted-foreground)]">
                {log.ipAddress || "local"} • {new Date(log.createdAt).toLocaleString()}
              </span>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
