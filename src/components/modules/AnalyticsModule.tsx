"use client";

import React, { useEffect, useState } from "react";
import { Download, TrendingUp, Eye, Heart, Users } from "lucide-react";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import { jsPDF } from "jspdf";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  PageHeader,
  Select,
  StatCard,
} from "@/components/ui/primitives";
import { useClients } from "./useClients";
import { formatCompactNumber } from "@/lib/utils";

interface Snapshot {
  id: string;
  platform: string;
  periodDate: string;
  followers: number;
  followerGrowth: number;
  reach: number;
  impressions: number;
  engagement: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  videoViews: number;
  isDemo: boolean;
}

export function AnalyticsModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [totals, setTotals] = useState({
    reach: 0,
    impressions: 0,
    engagement: 0,
    videoViews: 0,
    followerGrowth: 0,
  });
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [hasDemoOnly, setHasDemoOnly] = useState(false);

  useEffect(() => {
    let active = true;
    const q = isAdmin && selectedOrgId ? `?organizationId=${selectedOrgId}` : "";
    fetch(`/api/analytics${q}`)
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.totals) setTotals(data.totals);
        setSnapshots(data.snapshots || []);
        setHasDemoOnly(Boolean(data.hasDemoOnly));
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId]);

  const chartData = snapshots.map((s) => ({
    date: new Date(s.periodDate).toLocaleDateString(undefined, { month: "short", day: "numeric" }),
    reach: s.reach,
    impressions: s.impressions,
    engagement: s.engagement,
    followers: s.followers,
  }));

  const downloadPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("AliSocialPilot AI — Client Analytics Report", 14, 20);
    doc.setFontSize(10);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 28);
    if (hasDemoOnly) {
      doc.text("Note: Includes clearly labeled Demo Snapshot data (live OAuth analytics pending).", 14, 34);
    }
    doc.setFontSize(12);
    doc.text(`Total Reach: ${totals.reach.toLocaleString()}`, 14, 48);
    doc.text(`Total Impressions: ${totals.impressions.toLocaleString()}`, 14, 56);
    doc.text(`Total Engagement: ${totals.engagement.toLocaleString()}`, 14, 64);
    doc.text(`Video Views: ${totals.videoViews.toLocaleString()}`, 14, 72);
    doc.text(`Follower Growth: +${totals.followerGrowth.toLocaleString()}`, 14, 80);
    doc.save("alisocialpilot-analytics-report.pdf");
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Social Media Analytics & PDF Reports"
        description="Track follower growth, reach, impressions, engagement, and export client-ready PDF reports."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {isAdmin && clients.length > 0 && (
              <Select
                value={selectedOrgId}
                onChange={(e) => setSelectedOrgId(e.target.value)}
                className="w-52"
              >
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </Select>
            )}
            <Button onClick={downloadPdf}>
              <Download className="h-4 w-4" /> Export PDF Report
            </Button>
          </div>
        }
      />

      {hasDemoOnly && (
        <div className="flex items-center gap-2 rounded-xl border border-violet-500/30 bg-violet-500/10 p-3 text-xs text-violet-400">
          <Badge variant="demo">Demo Analytics</Badge>
          <span>
            Showing seeded demo snapshots. Live metrics automatically replace demo data once official OAuth tokens are connected.
          </span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Reach" value={formatCompactNumber(totals.reach)} icon={<Eye className="h-5 w-5" />} />
        <StatCard label="Impressions" value={formatCompactNumber(totals.impressions)} icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard label="Total Engagement" value={formatCompactNumber(totals.engagement)} icon={<Heart className="h-5 w-5" />} />
        <StatCard label="Follower Growth" value={`+${formatCompactNumber(totals.followerGrowth)}`} icon={<Users className="h-5 w-5" />} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Reach & Impressions Trend</h2>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Area type="monotone" dataKey="impressions" stroke="#6366f1" fill="#6366f1" fillOpacity={0.2} />
                <Area type="monotone" dataKey="reach" stroke="#10b981" fill="#10b981" fillOpacity={0.2} />
              </AreaChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-semibold">Daily Engagement Volume</h2>
          </CardHeader>
          <CardContent className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#334155" opacity={0.3} />
                <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="engagement" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
