"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users,
  Share2,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Sparkles,
  Workflow,
  Clock,
  ArrowRight,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  PageHeader,
  StatCard,
} from "@/components/ui/primitives";

interface OverviewData {
  metrics: {
    totalClients: number;
    activeClients: number;
    inactiveClients: number;
    totalSocialAccounts: number;
    scheduledPosts: number;
    publishedPosts: number;
    pendingApprovals: number;
    failedJobs: number;
    totalAiTokens: number;
    totalAiRequests: number;
    enabledWorkflows: number;
  };
  recentActivities: Array<{
    id: string;
    action: string;
    resource: string;
    createdAt: string;
    user?: { name: string; email: string } | null;
    organization?: { name: string; orgCode: string } | null;
  }>;
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);

  useEffect(() => {
    fetch("/api/overview")
      .then((r) => r.json())
      .then(setData)
      .catch(() => null);
  }, []);

  const m = data?.metrics;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Agency Command Center"
        description="Centralized overview across all client organizations, social channels, AI usage, approvals, and automation workflows."
        actions={
          <div className="flex gap-2">
            <Link href="/admin/clients">
              <Button variant="outline">Manage Clients</Button>
            </Link>
            <Link href="/admin/composer">
              <Button>
                Create Post <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total Clients"
          value={m?.totalClients ?? 0}
          sub={`${m?.activeClients ?? 0} active • ${m?.inactiveClients ?? 0} inactive`}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Connected Social Accounts"
          value={m?.totalSocialAccounts ?? 0}
          sub="Across all client workspaces"
          icon={<Share2 className="h-5 w-5" />}
        />
        <StatCard
          label="Scheduled / Published"
          value={`${m?.scheduledPosts ?? 0} / ${m?.publishedPosts ?? 0}`}
          sub="Queue & live posts"
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="Pending Approvals"
          value={m?.pendingApprovals ?? 0}
          sub="Awaiting client review"
          icon={<Clock className="h-5 w-5" />}
        />
        <StatCard
          label="Failed Publishing Jobs"
          value={m?.failedJobs ?? 0}
          sub="Check Publishing Queue"
          icon={<AlertTriangle className="h-5 w-5" />}
        />
        <StatCard
          label="AI API Usage"
          value={`${(m?.totalAiTokens ?? 0).toLocaleString()} tok`}
          sub={`${m?.totalAiRequests ?? 0} total AI calls`}
          icon={<Sparkles className="h-5 w-5" />}
        />
        <StatCard
          label="Automation Workflows"
          value={m?.enabledWorkflows ?? 0}
          sub="Active scheduled & n8n pipelines"
          icon={<Workflow className="h-5 w-5" />}
        />
        <StatCard
          label="System Security"
          value="Isolated"
          sub="AES-256-GCM + RBAC Active"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-semibold">Recent Client & Agency Activities</h2>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {(data?.recentActivities || []).length === 0 ? (
            <p className="text-sm text-[var(--muted-foreground)]">No recent audit events recorded yet.</p>
          ) : (
            data!.recentActivities.map((act) => (
              <div
                key={act.id}
                className="flex flex-col justify-between gap-2 rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-xs sm:flex-row sm:items-center"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="info">{act.action}</Badge>
                  <span className="font-medium">{act.resource}</span>
                  {act.organization && (
                    <span className="text-[var(--muted-foreground)]">
                      • {act.organization.name} ({act.organization.orgCode})
                    </span>
                  )}
                  {act.user && (
                    <span className="text-[var(--muted-foreground)]">by {act.user.name}</span>
                  )}
                </div>
                <span className="text-[var(--muted-foreground)]">
                  {new Date(act.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
