"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Inbox,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PanelsTopLeft,
  Radar,
  Settings,
  Users,
  X,
} from "lucide-react";
import type { ReactNode } from "react";
import type { RuntimeFlags } from "@/lib/types";

const NAV = [
  { href: "/", label: "Control Room", icon: LayoutDashboard },
  { href: "/leads", label: "Lead Finder", icon: Radar },
  { href: "/marketing", label: "Marketing", icon: Megaphone },
  { href: "/clients", label: "Client Manager", icon: Users },
  { href: "/sites", label: "Site Builder", icon: PanelsTopLeft },
  { href: "/approvals", label: "Approvals", icon: Inbox },
  { href: "/settings", label: "Settings", icon: Settings },
];

function Brand() {
  return (
    <Link href="/" className="flex items-center gap-3">
      <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-electric via-violet to-sky font-display text-lg font-bold text-white shadow-[0_0_30px_-8px_rgba(109,91,255,0.9)]">
        P
      </span>
      <span>
        <span className="block font-display text-[15px] font-semibold tracking-[0.02em] text-white">PRATECH</span>
        <span className="block text-[10px] font-semibold uppercase tracking-[0.24em] text-white/40">Agent Hub</span>
      </span>
    </Link>
  );
}

function NavLinks({ pathname, onNavigate }: { pathname: string; onNavigate?: () => void }) {
  return (
    <nav className="space-y-1">
      {NAV.map((item) => {
        const active = item.href === "/" ? pathname === "/" : pathname === item.href || pathname.startsWith(`${item.href}/`);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
              active
                ? "border border-white/10 bg-white/[0.07] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]"
                : "border border-transparent text-white/50 hover:bg-white/[0.04] hover:text-white"
            }`}
          >
            <Icon className={`h-[18px] w-[18px] ${active ? "text-violet" : ""}`} aria-hidden="true" />
            {item.label}
            {active ? <span className="ml-auto h-1.5 w-1.5 rounded-full bg-violet shadow-[0_0_10px_2px_rgba(167,139,250,0.7)]" /> : null}
          </Link>
        );
      })}
    </nav>
  );
}

function FlagRow({ flags }: { flags: RuntimeFlags }) {
  const rows = [
    { label: "AI", value: flags.ai ? "Connected" : "Template mode", ok: flags.ai },
    { label: "Email", value: flags.email ? "Connected" : "Off", ok: flags.email },
    { label: "Scheduler", value: flags.scheduler ? "Secret set" : "Needs secret", ok: flags.scheduler },
  ];
  return (
    <div className="space-y-2 rounded-2xl border border-white/[0.07] bg-white/[0.025] p-3">
      {rows.map((row) => (
        <div key={row.label} className="flex items-center justify-between gap-2 text-xs">
          <span className="text-white/45">{row.label}</span>
          <span className={`inline-flex items-center gap-1.5 font-medium ${row.ok ? "text-emerald" : "text-amber"}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${row.ok ? "bg-emerald" : "bg-amber"}`} />
            {row.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function Shell({
  children,
  flags,
}: {
  children: ReactNode;
  flags: RuntimeFlags;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);

  async function logout() {
    await fetch("/api/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  const sidebarBody = (
    <div className="flex h-full flex-col gap-6">
      <div className="px-1">
        <Brand />
      </div>
      <div className="flex-1">
        <p className="mb-2 px-3 text-[10px] font-semibold uppercase tracking-[0.22em] text-white/30">Workspace</p>
        <NavLinks pathname={pathname} onNavigate={() => setOpen(false)} />
      </div>
      <div className="space-y-3">
        <FlagRow flags={flags} />
        <button
          type="button"
          onClick={logout}
          className="flex w-full items-center gap-3 rounded-xl border border-transparent px-3 py-2.5 text-sm font-medium text-white/45 transition hover:bg-white/[0.04] hover:text-white"
        >
          <LogOut className="h-[18px] w-[18px]" aria-hidden="true" />
          Log out
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-ink text-white">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[248px] border-r border-white/[0.07] bg-[#090B12]/95 px-4 py-6 backdrop-blur-xl lg:block">
        {sidebarBody}
      </aside>

      {/* Mobile top bar */}
      <header className="sticky top-0 z-30 flex items-center justify-between border-b border-white/[0.07] bg-[#090B12]/90 px-4 py-3 backdrop-blur-xl lg:hidden">
        <Brand />
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          className="grid h-10 w-10 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-white/80"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </header>
      {open ? (
        <div className="fixed inset-x-0 top-[65px] bottom-0 z-40 overflow-y-auto border-t border-white/[0.07] bg-[#080A11]/98 px-4 py-5 backdrop-blur-xl lg:hidden">
          {sidebarBody}
        </div>
      ) : null}

      <main className="lg:pl-[248px]">
        <div className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8 lg:py-8">{children}</div>
      </main>
    </div>
  );
}
