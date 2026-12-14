"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Bell, CheckCheck } from "lucide-react";
import { Badge, Button, Card, CardContent, PageHeader } from "@/components/ui/primitives";

interface NotifRow {
  id: string;
  title: string;
  message: string;
  category: string;
  isRead: boolean;
  createdAt: string;
}

export function NotificationsModule() {
  const [items, setItems] = useState<NotifRow[]>([]);

  const load = useCallback(async () => {
    const res = await fetch("/api/notifications");
    const data = await res.json();
    setItems(data.notifications || []);
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/notifications")
      .then((res) => res.json())
      .then((data) => {
        if (active) setItems(data.notifications || []);
      });
    return () => {
      active = false;
    };
  }, []);

  const markAllRead = async () => {
    await fetch("/api/notifications", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({}),
    });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Real-time alerts for approvals, publishing confirmations, workflow runs, and system events."
        actions={
          <Button variant="outline" size="sm" onClick={markAllRead}>
            <CheckCheck className="h-4 w-4" /> Mark All Read
          </Button>
        }
      />

      <div className="space-y-3">
        {items.length === 0 ? (
          <Card className="p-8 text-center text-sm text-[var(--muted-foreground)]">
            No notifications yet.
          </Card>
        ) : (
          items.map((n) => (
            <Card key={n.id} className={n.isRead ? "opacity-70" : "border-indigo-500/40"}>
              <CardContent className="flex items-start justify-between gap-4 p-4">
                <div className="flex items-start gap-3">
                  <Bell className="mt-0.5 h-4 w-4 text-indigo-500 shrink-0" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-semibold">{n.title}</span>
                      <Badge variant={n.isRead ? "default" : "info"}>{n.category}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-[var(--muted-foreground)]">{n.message}</p>
                    <p className="mt-1 text-[11px] text-[var(--muted-foreground)]">
                      {new Date(n.createdAt).toLocaleString()}
                    </p>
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
