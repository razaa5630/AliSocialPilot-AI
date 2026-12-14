"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Plus, Trash2, Search } from "lucide-react";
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

interface Asset {
  id: string;
  name: string;
  type: string;
  url: string;
  tags: string[];
  isGenerated: boolean;
  createdAt: string;
}

export function MediaLibraryModule({ isAdmin }: { isAdmin: boolean }) {
  const { clients, selectedOrgId, setSelectedOrgId } = useClients(isAdmin);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [q, setQ] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("GRAPHIC");

  const load = useCallback(async () => {
    const params = new URLSearchParams();
    if (isAdmin && selectedOrgId) params.set("organizationId", selectedOrgId);
    if (q) params.set("q", q);
    if (typeFilter) params.set("type", typeFilter);
    const res = await fetch(`/api/media?${params.toString()}`);
    const data = await res.json();
    setAssets(data.assets || []);
  }, [isAdmin, selectedOrgId, q, typeFilter]);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (isAdmin && selectedOrgId) params.set("organizationId", selectedOrgId);
    if (q) params.set("q", q);
    if (typeFilter) params.set("type", typeFilter);
    fetch(`/api/media?${params.toString()}`)
      .then((res) => res.json())
      .then((data) => {
        if (active) setAssets(data.assets || []);
      });
    return () => {
      active = false;
    };
  }, [isAdmin, selectedOrgId, q, typeFilter]);

  const addAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    await fetch("/api/media", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        organizationId: isAdmin ? selectedOrgId : undefined,
        name,
        type,
        url: `/api/media/placeholder?label=${encodeURIComponent(name)}&bg=4f46e5`,
        isGenerated: true,
      }),
    });
    setName("");
    load();
  };

  const remove = async (id: string) => {
    await fetch(`/api/media?id=${id}`, { method: "DELETE" });
    load();
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Media Library"
        description="Isolated per-client storage for brand logos, generated graphics, thumbnails, and video assets."
        actions={
          isAdmin && clients.length > 0 ? (
            <Select
              value={selectedOrgId}
              onChange={(e) => setSelectedOrgId(e.target.value)}
              className="w-56"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          ) : null
        }
      />

      <Card>
        <CardContent className="grid gap-3 pt-5 md:grid-cols-5">
          <div className="relative md:col-span-2">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-[var(--muted-foreground)]" />
            <Input
              className="pl-9"
              placeholder="Search assets..."
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </div>
          <Select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)}>
            <option value="">All Types</option>
            <option value="IMAGE">Images</option>
            <option value="VIDEO">Videos</option>
            <option value="GRAPHIC">Generated Graphics</option>
            <option value="THUMBNAIL">Thumbnails</option>
            <option value="LOGO">Brand Logos</option>
          </Select>
          <Input
            placeholder="New asset name..."
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
          <div className="flex gap-2">
            <Select value={type} onChange={(e) => setType(e.target.value)}>
              <option value="GRAPHIC">Graphic</option>
              <option value="LOGO">Logo</option>
              <option value="THUMBNAIL">Thumbnail</option>
              <option value="IMAGE">Image</option>
            </Select>
            <Button onClick={addAsset}>
              <Plus className="h-4 w-4" /> Add
            </Button>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {assets.map((a) => (
          <Card key={a.id} className="overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.url} alt={a.name} className="h-40 w-full object-cover" />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{a.name}</p>
                <div className="mt-1 flex gap-1.5">
                  <Badge variant="info">{a.type}</Badge>
                  {a.isGenerated && <Badge variant="demo">AI Studio</Badge>}
                </div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => remove(a.id)}>
                <Trash2 className="h-4 w-4 text-rose-500" />
              </Button>
            </CardHeader>
          </Card>
        ))}
      </div>
    </div>
  );
}
