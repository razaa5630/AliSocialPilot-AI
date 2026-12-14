"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, XCircle, RotateCcw, MessageSquare } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  Input,
  PageHeader,
} from "@/components/ui/primitives";

interface ApprovalItem {
  id: string;
  status: string;
  requestedAt: string;
  decidedAt: string | null;
  decisionNotes: string | null;
  organization: { name: string; orgCode: string };
  post: {
    id: string;
    title: string;
    caption: string;
    hashtags: string[];
    targetPlatforms: string[];
    scheduledFor: string | null;
  };
  comments: Array<{
    id: string;
    comment: string;
    createdAt: string;
    author: { name: string; role: string };
  }>;
}

export function ApprovalsModule() {
  const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
  const [notes, setNotes] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    const res = await fetch("/api/approvals");
    const data = await res.json();
    setApprovals(data.approvals || []);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/approvals")
      .then((res) => res.json())
      .then((data) => {
        if (active) setApprovals(data.approvals || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const act = async (
    approvalRequestId: string,
    decision: "APPROVED" | "REJECTED" | "REVISION_REQUESTED" | "COMMENT"
  ) => {
    await fetch("/api/approvals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        approvalRequestId,
        decision,
        comment: notes[approvalRequestId] || "",
      }),
    });
    setNotes((prev) => ({ ...prev, [approvalRequestId]: "" }));
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Client Approval Center"
        description="Review content previews, approve posts for publishing, reject, or request revisions with timestamped comments."
      />

      <div className="space-y-4">
        {approvals.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[var(--muted-foreground)]">
            No content items are currently awaiting approval.
          </Card>
        ) : (
          approvals.map((item) => (
            <Card key={item.id}>
              <CardHeader className="flex flex-col justify-between gap-2 sm:flex-row sm:items-center">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-base font-semibold">{item.post.title}</h3>
                    <Badge
                      variant={
                        item.status === "APPROVED"
                          ? "success"
                          : item.status === "REJECTED"
                          ? "danger"
                          : "warning"
                      }
                    >
                      {item.status}
                    </Badge>
                    {item.post.targetPlatforms.map((p) => (
                      <Badge key={p} variant="info">
                        {p}
                      </Badge>
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-[var(--muted-foreground)]">
                    {item.organization.name} • Requested {new Date(item.requestedAt).toLocaleString()}
                    {item.post.scheduledFor
                      ? ` • Scheduled for ${new Date(item.post.scheduledFor).toLocaleString()}`
                      : ""}
                  </p>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="rounded-xl border border-[var(--border)] bg-[var(--muted)]/40 p-4 text-sm">
                  <p className="whitespace-pre-wrap">{item.post.caption}</p>
                  {item.post.hashtags.length > 0 && (
                    <p className="mt-2 text-xs text-indigo-400">{item.post.hashtags.join(" ")}</p>
                  )}
                </div>

                {item.comments.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-[var(--muted-foreground)]">Approval History & Comments</p>
                    {item.comments.map((c) => (
                      <div key={c.id} className="rounded-lg border border-[var(--border)] px-3 py-2 text-xs">
                        <span className="font-semibold">{c.author.name}</span>:{" "}
                        <span>{c.comment}</span>
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    placeholder="Add feedback or revision notes..."
                    value={notes[item.id] || ""}
                    onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  />
                  <div className="flex flex-wrap gap-2 shrink-0">
                    <Button size="sm" onClick={() => act(item.id, "APPROVED")}>
                      <CheckCircle2 className="h-3.5 w-3.5" /> Approve
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => act(item.id, "REVISION_REQUESTED")}>
                      <RotateCcw className="h-3.5 w-3.5" /> Request Revision
                    </Button>
                    <Button size="sm" variant="danger" onClick={() => act(item.id, "REJECTED")}>
                      <XCircle className="h-3.5 w-3.5" /> Reject
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => act(item.id, "COMMENT")}>
                      <MessageSquare className="h-3.5 w-3.5" /> Comment
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
