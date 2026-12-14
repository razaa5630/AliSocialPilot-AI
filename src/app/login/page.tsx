"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Sparkles, Lock, Mail, ArrowRight, ShieldAlert } from "lucide-react";
import { Button, Card, Input } from "@/components/ui/primitives";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        setLoading(false);
        return;
      }
      router.push(data.redirectTo || "/");
      router.refresh();
    } catch {
      setError("Network error while signing in");
      setLoading(false);
    }
  };

  const quickFill = (demoEmail: string, demoPass: string) => {
    setEmail(demoEmail);
    setPassword(demoPass);
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-slate-950 via-indigo-950/40 to-slate-950 p-4 text-slate-100">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 shadow-lg shadow-indigo-500/30">
            <Sparkles className="h-6 w-6 text-white" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight">AliSocialPilot AI</h1>
          <p className="mt-1 text-sm text-slate-400">
            Private Agency & Client Social Media Automation Platform
          </p>
        </div>

        <Card className="border-slate-800 bg-slate-900/80 p-6 backdrop-blur-xl">
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Work Email
              </label>
              <div className="relative">
                <Mail className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <Input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@company.com"
                  className="border-slate-700 bg-slate-950 pl-9 text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-300">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
                <Input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="border-slate-700 bg-slate-950 pl-9 text-slate-100"
                />
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300">
                <ShieldAlert className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <Button type="submit" disabled={loading} className="w-full py-2.5">
              {loading ? "Signing in..." : "Sign In to Workspace"}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </form>

          <div className="mt-5 border-t border-slate-800 pt-4">
            <p className="mb-2 text-[11px] font-medium uppercase tracking-wider text-slate-400">
              Private Agency Access (Seeded Credentials)
            </p>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <button
                type="button"
                onClick={() => quickFill("admin@alisocialpilot.ai", "Admin@12345")}
                className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2 text-left hover:border-indigo-500/50 cursor-pointer"
              >
                <span className="block font-semibold text-indigo-400">Super Admin</span>
                <span className="text-slate-400">admin@alisocialpilot.ai</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill("team@alisocialpilot.ai", "Team@12345")}
                className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2 text-left hover:border-indigo-500/50 cursor-pointer"
              >
                <span className="block font-semibold text-sky-400">Agency Team</span>
                <span className="text-slate-400">team@alisocialpilot.ai</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill("owner@novafit.com", "Client@12345")}
                className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2 text-left hover:border-emerald-500/50 cursor-pointer"
              >
                <span className="block font-semibold text-emerald-400">Client Owner</span>
                <span className="text-slate-400">owner@novafit.com</span>
              </button>
              <button
                type="button"
                onClick={() => quickFill("approver@novafit.com", "Approver@12345")}
                className="rounded-lg border border-slate-800 bg-slate-950/70 px-2.5 py-2 text-left hover:border-amber-500/50 cursor-pointer"
              >
                <span className="block font-semibold text-amber-400">Client Approver</span>
                <span className="text-slate-400">approver@novafit.com</span>
              </button>
            </div>
          </div>
        </Card>

        <p className="text-center text-xs text-slate-500">
          Internal Agency Platform — Accounts are provisioned exclusively by the agency owner.
        </p>
      </div>
    </div>
  );
}
