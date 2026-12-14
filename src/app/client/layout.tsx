import React, { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, isClientRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { DashboardShell } from "@/components/layout/DashboardShell";

async function ClientAuthGate({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!isClientRole(session.role)) redirect("/admin");

  const org = session.primaryOrganizationId
    ? await prisma.organization.findUnique({
        where: { id: session.primaryOrganizationId },
        select: { name: true, orgCode: true },
      })
    : null;

  return (
    <DashboardShell
      mode="CLIENT"
      userName={session.name}
      userRole={session.role}
      orgName={org ? `${org.name} (${org.orgCode})` : "Client Workspace"}
    >
      {children}
    </DashboardShell>
  );
}

export default function ClientLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" />}>
      <ClientAuthGate>{children}</ClientAuthGate>
    </Suspense>
  );
}
