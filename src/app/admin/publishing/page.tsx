"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Play, RefreshCw, AlertTriangle } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  PageHeader,
} from "@/components/ui/primitives";

interface PublishingJobRow {
  id: string;
  platform: string;
  status: string;
  scheduledAt: string;
  executedAt: string | null;
  manualRequired: boolean;
  manualNotes: string | null;
  errorMessage: string | null;
  retryCount: number;
  organization: { name: string; orgCode: string };
  post: { title: string; caption: string; status: string };
  socialAccount: { accountName: string; handle: string; isDemo: boolean };
}

export default function AdminPublishingQueuePage() {
  const [jobs, setJobs] = useState<PublishingJobRow[]>([]);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/publishing");
    const data = await res.json();
    setJobs(data.jobs || []);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/publishing")
      .then((res) => res.json())
      .then((data) => {
        if (active) setJobs(data.jobs || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const runJob = async (jobId: string) => {
    setBusyId(jobId);
    try {
      await fetch("/api/publishing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ jobId }),
      });
      load();
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Publishing Queue & Logs"
        description="Monitor scheduled and immediate publishing jobs. Official API confirmation is required before marking any post Published."
      />

      <div className="space-y-4">
        {jobs.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[var(--muted-foreground)]">
            No publishing jobs queued yet. Schedule or publish a post from the Post Composer.
          </Card>
        ) : (
          jobs.map((job) => (
            <Card key={job.id}>
              <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-semibold">{job.post.title}</h3>
                    <Badge variant="info">{job.platform}</Badge>
                    <Badge
                      variant={
                        job.status === "COMPLETED"
                          ? "success"
                          : job.status === "FAILED"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {job.status}
                    </Badge>
                    {job.socialAccount.isDemo && <Badge variant="demo">Demo Channel</Badge>}
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    {job.organization.name} • {job.socialAccount.handle} • Scheduled{" "}
                    {new Date(job.scheduledAt).toLocaleString()}
                  </p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={busyId === job.id}
                  onClick={() => runJob(job.id)}
                >
                  {job.status === "FAILED" ? (
                    <>
                      <RefreshCw className="h-3.5 w-3.5" /> Retry Publish
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> Execute Now
                    </>
                  )}
                </Button>
              </CardHeader>
              {(job.manualNotes || job.errorMessage) && (
                <CardContent className="pt-0">
                  <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-500">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                    <div>
                      <p className="font-semibold">
                        {job.manualRequired ? "Manual Publishing Instructions" : "Publishing Error"}
                      </p>
                      <p className="mt-0.5">{job.manualNotes || job.errorMessage}</p>
                    </div>
                  </div>
                </CardContent>
              )}
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
