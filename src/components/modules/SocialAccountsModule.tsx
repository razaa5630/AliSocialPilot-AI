"use client";

import React, { useCallback, useEffect, useState } from "react";
import { RefreshCw, Unplug, Plus, ShieldCheck, AlertTriangle } from "lucide-react";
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

interface AccountRow {
  id: string;
  platform: string;
  accountName: string;
  handle: string;
  followersCount: number;
  connectionStatus: string;
  isDemo: boolean;
  permissions: string[];
  organization?: { id: string; name: string; orgCode: string };
}

interface RegistryRow {
  platform: string;
  displayName: string;
  supportsDirectPost: boolean;
  supportsVideo: boolean;
  supportsCarousel: boolean;
  supportsAnalytics: boolean;
  supportsProfileWrite: boolean;
  maxCaptionLength: number;
  oauthConfigured: boolean;
  limitationsNote: string;
}

export function SocialAccountsModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [accounts, setAccounts] = useState<AccountRow[]>([]);
  const [registry, setRegistry] = useState<RegistryRow[]>([]);
  const [platform, setPlatform] = useState("INSTAGRAM");
  const [accountName, setAccountName] = useState("");
  const [handle, setHandle] = useState("");
  const [botToken, setBotToken] = useState("");
  const [msg, setMsg] = useState("");

  const load = useCallback(async () => {
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    const res = await fetch(`/api/social/accounts${q}`);
    const data = await res.json();
    setAccounts(data.accounts || []);
    setRegistry(data.registry || []);
  }, [isAdmin, selectedOrgId]);

  useEffect(() => {
    let active = true;
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    fetch(`/api/social/accounts${q}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setAccounts(data.accounts || []);
        setRegistry(data.registry || []);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId]);

  const handleOAuth = async () => {
    setMsg("");
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    const res = await fetch(`/api/oauth/${platform.toLowerCase()}/authorize${q}`);
    const data = await res.json();
    if (data.authorizeUrl) {
      window.location.href = data.authorizeUrl;
    } else {
      setMsg(data.message || "Official OAuth credentials not set in .env; use Demo/Sandbox connection below.");
    }
  };

  const handleConnect = async (e: React.FormEvent) => {
    e.preventDefault();
    setMsg("");
    const res = await fetch("/api/social/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: isAdmin ? selectedOrgId : undefined,
        platform,
        accountName,
        handle,
        mode: platform === "TELEGRAM" && botToken ? "TELEGRAM_BOT" : "DEMO",
        telegramBotToken: botToken || undefined,
      }),
    });
    if (res.ok) {
      setAccountName("");
      setHandle("");
      setBotToken("");
      setMsg("Social account connected to workspace.");
      load();
    } else {
      const err = await res.json();
      setMsg(err.error || "Failed to connect account");
    }
  };

  const toggleConnection = async (id: string, action: "DISCONNECT" | "RECONNECT") => {
    await fetch(`/api/social/accounts/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Social Media Accounts"
        description="Connect and manage official OAuth social channels. Passwords are never collected; tokens are AES-256-GCM encrypted."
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

      {msg && (
        <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-3 text-xs text-indigo-400">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader>
            <h2 className="text-sm font-semibold">Connect New Channel</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleConnect} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Platform</label>
                <Select value={platform} onChange={(e) => setPlatform(e.target.value)}>
                  {registry.map((r) => (
                    <option key={r.platform} value={r.platform}>
                      {r.displayName} {r.oauthConfigured ? "(OAuth Ready)" : "(Demo / Bot)"}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Account / Page Name</label>
                <Input
                  required
                  value={accountName}
                  onChange={(e) => setAccountName(e.target.value)}
                  placeholder="e.g. NovaFit Official"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-[var(--muted-foreground)]">Handle / Channel ID</label>
                <Input
                  required
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@novafit or @channel"
                />
              </div>
              {platform === "TELEGRAM" && (
                <div>
                  <label className="mb-1 block text-xs text-[var(--muted-foreground)]">
                    Telegram Bot Token (Encrypted Server-Side)
                  </label>
                  <Input
                    type="password"
                    value={botToken}
                    onChange={(e) => setBotToken(e.target.value)}
                    placeholder="123456:ABC-DEF..."
                  />
                </div>
              )}
              <div className="flex flex-col gap-2 pt-1">
                {platform !== "TELEGRAM" && (
                  <Button type="button" variant="outline" onClick={handleOAuth}>
                    <ShieldCheck className="h-4 w-4" />
                    Authorize via Official OAuth 2.0
                  </Button>
                )}
                <Button type="submit">
                  <Plus className="h-4 w-4" />
                  {platform === "TELEGRAM" && botToken ? "Connect Bot Channel" : "Connect Sandbox / Demo Account"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card className="lg:col-span-2">
          <CardHeader>
            <h2 className="text-sm font-semibold">Connected Accounts ({accounts.length})</h2>
          </CardHeader>
          <CardContent className="space-y-3">
            {accounts.length === 0 ? (
              <p className="text-sm text-[var(--muted-foreground)]">No social accounts connected yet.</p>
            ) : (
              accounts.map((acc) => (
                <div
                  key={acc.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[var(--border)] p-3.5 sm:flex-row sm:items-center"
                >
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm">{acc.accountName}</span>
                      <Badge variant="info">{acc.platform}</Badge>
                      {acc.isDemo && <Badge variant="demo">Demo Mode</Badge>}
                      <Badge
                        variant={
                          acc.connectionStatus === "CONNECTED" || acc.connectionStatus === "DEMO"
                            ? "success"
                            : "danger"
                        }
                      >
                        {acc.connectionStatus}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                      {acc.handle} • {acc.followersCount.toLocaleString()} followers
                      {acc.organization ? ` • ${acc.organization.name}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {acc.connectionStatus === "DISCONNECTED" ? (
                      <Button size="sm" variant="outline" onClick={() => toggleConnection(acc.id, "RECONNECT")}>
                        <RefreshCw className="h-3.5 w-3.5" /> Reconnect
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => toggleConnection(acc.id, "DISCONNECT")}>
                        <Unplug className="h-3.5 w-3.5" /> Disconnect
                      </Button>
                    )}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>

      {/* Platform Capability Registry */}
      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Official Platform Capability Registry</h2>
          <p className="text-xs text-[var(--muted-foreground)]">
            Unsupported API features are explicitly disabled so the platform never fabricates unsupported capabilities.
          </p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[var(--border)] text-[var(--muted-foreground)]">
                <th className="py-2 pr-4">Platform</th>
                <th className="py-2 pr-4">Direct Post</th>
                <th className="py-2 pr-4">Video</th>
                <th className="py-2 pr-4">Carousel</th>
                <th className="py-2 pr-4">Analytics</th>
                <th className="py-2 pr-4">Bio Write</th>
                <th className="py-2 pr-4">Max Chars</th>
                <th className="py-2">API Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {registry.map((r) => (
                <tr key={r.platform}>
                  <td className="py-2.5 pr-4 font-medium">{r.displayName}</td>
                  <td className="py-2.5 pr-4">{r.supportsDirectPost ? "Yes" : "No"}</td>
                  <td className="py-2.5 pr-4">{r.supportsVideo ? "Yes" : "No"}</td>
                  <td className="py-2.5 pr-4">{r.supportsCarousel ? "Yes" : "No"}</td>
                  <td className="py-2.5 pr-4">{r.supportsAnalytics ? "Yes" : "No"}</td>
                  <td className="py-2.5 pr-4">{r.supportsProfileWrite ? "Yes" : "Manual"}</td>
                  <td className="py-2.5 pr-4">{r.maxCaptionLength.toLocaleString()}</td>
                  <td className="py-2.5 text-[var(--muted-foreground)]">
                    <span className="inline-flex items-center gap-1">
                      <AlertTriangle className="h-3 w-3 text-amber-500 shrink-0" />
                      {r.limitationsNote}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
