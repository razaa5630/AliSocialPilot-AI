"use client";

import { useEffect, useState } from "react";

export interface ClientOption {
  id: string;
  orgCode: string;
  name: string;
  status: string;
}

export function useClients(isAdmin: boolean) {
  const [clients, setClients] = useState<ClientOption[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");

  useEffect(() => {
    if (!isAdmin) return;
    fetch("/api/clients")
      .then((r) => r.json())
      .then((d) => {
        const list = (d.clients || []) as ClientOption[];
        setClients(list);
        if (list.length > 0 && !selectedOrgId) {
          setSelectedOrgId(list[0].id);
        }
      })
      .catch(() => null);
  }, [isAdmin, selectedOrgId]);

  return { clients, selectedOrgId, setSelectedOrgId };
}
