import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, isAgencyRole } from "@/lib/auth";
import { DashboardShell } from "@/components/layout/DashboardShell";

async function AdminAuthGate({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!isAgencyRole(session.role)) redirect("/client");

  return (
    <DashboardShell
      mode="ADMIN"
      userName={session.name}
      userRole={session.role}
    >
      {children}
    </DashboardShell>
  );
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" />}>
      <AdminAuthGate>{children}</AdminAuthGate>
    </Suspense>
  );
}
