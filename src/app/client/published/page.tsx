"use client";

import React, { useEffect, useState } from "react";
import { FileCheck } from "lucide-react";
import { Badge, Card, CardContent, CardHeader, PageHeader } from "@/components/ui/primitives";

interface PostRow {
  id: string;
  title: string;
  caption: string;
  targetPlatforms: string[];
  status: string;
  publishedAt: string | null;
  updatedAt: string;
}

export default function ClientPublishedPostsPage() {
  const [posts, setPosts] = useState<PostRow[]>([]);

  useEffect(() => {
    fetch("/api/posts?status=PUBLISHED")
      .then((r) => r.json())
      .then((d) => setPosts(d.posts || []))
      .catch(() => null);
  }, []);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Published Posts"
        description="Confirmed live posts published to your connected social media channels."
      />

      <div className="space-y-3">
        {posts.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[var(--muted-foreground)]">
            No confirmed published posts yet.
          </Card>
        ) : (
          posts.map((p) => (
            <Card key={p.id}>
              <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                  <FileCheck className="h-4 w-4 text-emerald-500" />
                  <h3 className="text-sm font-semibold">{p.title}</h3>
                </div>
                <div className="flex gap-1.5">
                  {p.targetPlatforms.map((pl) => (
                    <Badge key={pl} variant="info">
                      {pl}
                    </Badge>
                  ))}
                  <Badge variant="success">PUBLISHED</Badge>
                </div>
              </CardHeader>
              <CardContent className="text-xs text-[var(--muted-foreground)]">
                <p className="whitespace-pre-wrap">{p.caption}</p>
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </div>
  );
}
