"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  LayoutDashboard,
  Users,
  Share2,
  Sparkles,
  Video,
  PenSquare,
  Calendar,
  Send,
  TrendingUp,
  Target,
  BarChart3,
  Bot,
  Workflow,
  Image as ImageIcon,
  Palette,
  UserCog,
  KeyRound,
  Bell,
  Settings,
  CheckCircle2,
  FileCheck,
  MessageSquarePlus,
  LogOut,
  Moon,
  Sun,
  Menu,
  X,
  ShieldCheck,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/primitives";

export interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
}

const ADMIN_NAV: NavItem[] = [
  { label: "Overview", href: "/admin", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "Clients Management", href: "/admin/clients", icon: <Users className="h-4 w-4" /> },
  { label: "Social Accounts", href: "/admin/social-accounts", icon: <Share2 className="h-4 w-4" /> },
  { label: "AI Content Studio", href: "/admin/content-studio", icon: <Sparkles className="h-4 w-4" /> },
  { label: "Reel & Video Studio", href: "/admin/reel-studio", icon: <Video className="h-4 w-4" /> },
  { label: "Post Composer", href: "/admin/composer", icon: <PenSquare className="h-4 w-4" /> },
  { label: "Content Calendar", href: "/admin/calendar", icon: <Calendar className="h-4 w-4" /> },
  { label: "Publishing Queue", href: "/admin/publishing", icon: <Send className="h-4 w-4" /> },
  { label: "Trending & Discovery", href: "/admin/trending", icon: <TrendingUp className="h-4 w-4" /> },
  { label: "Competitor Analysis", href: "/admin/competitors", icon: <Target className="h-4 w-4" /> },
  { label: "Analytics & Reports", href: "/admin/analytics", icon: <BarChart3 className="h-4 w-4" /> },
  { label: "AI Agents", href: "/admin/agents", icon: <Bot className="h-4 w-4" /> },
  { label: "Automation Workflows", href: "/admin/workflows", icon: <Workflow className="h-4 w-4" /> },
  { label: "Media Library", href: "/admin/media", icon: <ImageIcon className="h-4 w-4" /> },
  { label: "Brand Management", href: "/admin/brands", icon: <Palette className="h-4 w-4" /> },
  { label: "Team Management", href: "/admin/team", icon: <UserCog className="h-4 w-4" /> },
  { label: "AI API Settings", href: "/admin/ai-settings", icon: <KeyRound className="h-4 w-4" /> },
  { label: "Notifications", href: "/admin/notifications", icon: <Bell className="h-4 w-4" /> },
  { label: "System Settings", href: "/admin/settings", icon: <Settings className="h-4 w-4" /> },
];

const CLIENT_NAV: NavItem[] = [
  { label: "Overview", href: "/client", icon: <LayoutDashboard className="h-4 w-4" /> },
  { label: "My Social Accounts", href: "/client/social-accounts", icon: <Share2 className="h-4 w-4" /> },
  { label: "AI Content Studio", href: "/client/content-studio", icon: <Sparkles className="h-4 w-4" /> },
  { label: "Create Post", href: "/client/composer", icon: <PenSquare className="h-4 w-4" /> },
  { label: "Reel Studio", href: "/client/reel-studio", icon: <Video className="h-4 w-4" /> },
  { label: "Content Calendar", href: "/client/calendar", icon: <Calendar className="h-4 w-4" /> },
  { label: "Approval Center", href: "/client/approvals", icon: <CheckCircle2 className="h-4 w-4" /> },
  { label: "Published Posts", href: "/client/published", icon: <FileCheck className="h-4 w-4" /> },
  { label: "Trending Content", href: "/client/trending", icon: <TrendingUp className="h-4 w-4" /> },
  { label: "Analytics", href: "/client/analytics", icon: <BarChart3 className="h-4 w-4" /> },
  { label: "Brand Profile", href: "/client/brand", icon: <Palette className="h-4 w-4" /> },
  { label: "Media Library", href: "/client/media", icon: <ImageIcon className="h-4 w-4" /> },
  { label: "Content Requests", href: "/client/requests", icon: <MessageSquarePlus className="h-4 w-4" /> },
  { label: "Notifications", href: "/client/notifications", icon: <Bell className="h-4 w-4" /> },
  { label: "Account Settings", href: "/client/settings", icon: <Settings className="h-4 w-4" /> },
];

export function DashboardShell({
  mode,
  userName,
  userRole,
  orgName,
  children,
}: {
  mode: "ADMIN" | "CLIENT";
  userName: string;
  userRole: string;
  orgName?: string;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [dark, setDark] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("asp_theme");
    const isDark = saved ? saved === "dark" : true;
    document.documentElement.classList.toggle("dark", isDark);
    queueMicrotask(() => setDark(isDark));
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    localStorage.setItem("asp_theme", next ? "dark" : "light");
    document.documentElement.classList.toggle("dark", next);
  };

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  };

  const navItems = mode === "ADMIN" ? ADMIN_NAV : CLIENT_NAV;

  const sidebarContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-[var(--border)] px-5 py-4">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-md shadow-indigo-500/25">
          <Sparkles className="h-5 w-5" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-bold tracking-tight">AliSocialPilot AI</p>
          <p className="truncate text-[11px] text-[var(--muted-foreground)]">
            {mode === "ADMIN" ? "Agency Command Center" : orgName || "Client Workspace"}
          </p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
        {navItems.map((item) => {
          const active =
            item.href === "/admin" || item.href === "/client"
              ? pathname === item.href
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={cn(
                "flex items-center gap-3 rounded-xl px-3 py-2 text-xs font-medium transition-all",
                active
                  ? "bg-indigo-600 text-white shadow-sm shadow-indigo-600/25"
                  : "text-[var(--muted-foreground)] hover:bg-[var(--muted)] hover:text-[var(--foreground)]"
              )}
            >
              {item.icon}
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-[var(--border)] p-4">
        <div className="mb-3 rounded-xl bg-[var(--muted)] p-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-emerald-500" />
            <span className="truncate text-xs font-semibold">{userName}</span>
          </div>
          <div className="mt-1.5 flex items-center justify-between">
            <Badge variant="info" className="text-[10px]">
              {userRole.replace(/_/g, " ")}
            </Badge>
          </div>
        </div>
        <button
          onClick={handleLogout}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--border)] px-3 py-2 text-xs font-medium text-[var(--muted-foreground)] transition hover:bg-rose-500/10 hover:text-rose-500 cursor-pointer"
        >
          <LogOut className="h-3.5 w-3.5" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-[var(--border)] bg-[var(--card)] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 w-64 bg-[var(--card)] shadow-xl">
            <button
              onClick={() => setMobileOpen(false)}
              className="absolute right-3 top-4 rounded-lg p-1 text-[var(--muted-foreground)]"
            >
              <X className="h-5 w-5" />
            </button>
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--card)]/80 px-4 backdrop-blur-md lg:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-[var(--muted-foreground)] hover:bg-[var(--muted)] lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Badge variant={mode === "ADMIN" ? "info" : "success"}>
              {mode === "ADMIN" ? "Private Agency Portal" : "Private Client Portal"}
            </Badge>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={toggleTheme}
              title="Toggle Dark / Light Mode"
              className="rounded-xl border border-[var(--border)] p-2 text-[var(--muted-foreground)] transition hover:bg-[var(--muted)] hover:text-[var(--foreground)] cursor-pointer"
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </header>

        <motion.main
          key={pathname}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18 }}
          className="flex-1 p-4 lg:p-8"
        >
          {children}
        </motion.main>
      </div>
    </div>
  );
}
