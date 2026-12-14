import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession, isAgencyRole } from "@/lib/auth";

async function HomeRedirect() {
  const session = await getSession();
  if (!session) {
    redirect("/login");
  }
  redirect(isAgencyRole(session.role) ? "/admin" : "/client");
  return null;
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[var(--background)]" />}>
      <HomeRedirect />
    </Suspense>
  );
}
