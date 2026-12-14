"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Share2,
  Users,
  CalendarClock,
  CheckCircle2,
  Heart,
  TrendingUp,
  FileCheck,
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
import { formatCompactNumber } from "@/lib/utils";

interface ClientOverviewData {
  metrics: {
    connectedAccounts: number;
    totalFollowers: number;
    scheduledPosts: number;
    publishedPosts: number;
    pendingApprovals: number;
    totalEngagement: number;
    totalFollowerGrowth: number;
  };
  socialAccounts: Array<{
    id: string;
    platform: string;
    accountName: string;
    handle: string;
    followersCount: number;
    connectionStatus: string;
    isDemo: boolean;
  }>;
  recentPosts: Array<{
    id: string;
    title: string;
    status: string;
    updatedAt: string;
  }>;
}

export default function ClientOverviewPage() {
  const [data, setData] = useState<ClientOverviewData | null>(null);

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
        title="Client Workspace Overview"
        description="Your private social media command center — review approvals, track growth, and monitor scheduled content."
        actions={
          <div className="flex gap-2">
            <Link href="/client/approvals">
              <Button variant="outline">Review Approvals</Button>
            </Link>
            <Link href="/client/analytics">
              <Button>
                View Reports <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </div>
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Connected Accounts"
          value={m?.connectedAccounts ?? 0}
          icon={<Share2 className="h-5 w-5" />}
        />
        <StatCard
          label="Total Followers"
          value={formatCompactNumber(m?.totalFollowers ?? 0)}
          sub={`+${m?.totalFollowerGrowth ?? 0} recent growth`}
          icon={<Users className="h-5 w-5" />}
        />
        <StatCard
          label="Pending Approvals"
          value={m?.pendingApprovals ?? 0}
          sub="Ready for your review"
          icon={<CheckCircle2 className="h-5 w-5" />}
        />
        <StatCard
          label="Scheduled / Published"
          value={`${m?.scheduledPosts ?? 0} / ${m?.publishedPosts ?? 0}`}
          icon={<CalendarClock className="h-5 w-5" />}
        />
        <StatCard
          label="Total Engagement"
          value={formatCompactNumber(m?.totalEngagement ?? 0)}
          icon={<Heart className="h-5 w-5" />}
        />
        <StatCard
          label="Account Growth"
          value={`+${m?.totalFollowerGrowth ?? 0}`}
          icon={<TrendingUp className="h-5 w-5" />}
        />
        <StatCard
          label="Published Content"
          value={m?.publishedPosts ?? 0}
          icon={<FileCheck className="h-5 w-5" />}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">My Social Channels</h2>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.socialAccounts || []).map((acc) => (
              <div
                key={acc.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold">{acc.accountName}</span>{" "}
                  <span className="text-[var(--muted-foreground)]">({acc.handle})</span>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant="info">{acc.platform}</Badge>
                  {acc.isDemo && <Badge variant="demo">Demo</Badge>}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Recent Content Activity</h2>
          </CardHeader>
          <CardContent className="space-y-2.5">
            {(data?.recentPosts || []).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-[var(--border)] px-3.5 py-2.5 text-xs"
              >
                <span className="font-medium">{p.title}</span>
                <Badge variant={p.status === "PUBLISHED" ? "success" : "warning"}>
                  {p.status}
                </Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
