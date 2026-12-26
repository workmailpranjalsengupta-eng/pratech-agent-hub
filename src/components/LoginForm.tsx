"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2, Lock } from "lucide-react";

export default function LoginForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!password || busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const data = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(data.error || "Could not sign in.");
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setError("Could not reach the hub server. Is it running?");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden px-4 py-12">
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute left-1/2 top-[-20%] h-[520px] w-[820px] -translate-x-1/2 rounded-full bg-electric/20 blur-[140px]" />
        <div className="absolute bottom-[-25%] right-[-10%] h-[420px] w-[520px] rounded-full bg-sky/10 blur-[120px]" />
        <div className="absolute bottom-[-20%] left-[-10%] h-[360px] w-[460px] rounded-full bg-violet/10 blur-[120px]" />
      </div>

      <div className="relative z-10 grid w-full max-w-5xl overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#0B0E17]/80 shadow-card backdrop-blur-xl lg:grid-cols-[1.05fr_0.95fr]">
        <div className="hidden flex-col justify-between border-r border-white/[0.06] p-10 lg:flex">
          <div>
            <div className="flex items-center gap-3">
              <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-electric via-violet to-sky font-display text-xl font-bold shadow-glow">
                P
              </span>
              <div>
                <p className="font-display text-lg font-semibold tracking-[0.02em]">PRATECH</p>
                <p className="text-[10px] font-semibold uppercase tracking-[0.26em] text-white/40">Agent Hub</p>
              </div>
            </div>
            <h1 className="mt-10 max-w-sm font-display text-4xl font-semibold leading-[1.05] tracking-[-0.04em]">
              Your agents.<br />
              One control room.
            </h1>
            <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/50">
              Find leads in India and abroad, draft honest outreach, track clients and payments, and build website
              drafts. Nothing leaves the hub without your approval.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["Lead Finder", "#38BDF8"],
              ["Marketing", "#A78BFA"],
              ["Client Manager", "#FBBF24"],
              ["Site Builder", "#34D399"],
            ].map(([name, color]) => (
              <div key={name} className="flex items-center gap-2.5 rounded-xl border border-white/[0.07] bg-white/[0.03] px-3.5 py-3">
                <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
                <span className="text-xs font-medium text-white/70">{name}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="p-7 sm:p-10">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-gradient-to-br from-electric via-violet to-sky font-display text-lg font-bold">
              P
            </span>
            <div>
              <p className="font-display text-base font-semibold">PRATECH</p>
              <p className="text-[10px] font-semibold uppercase tracking-[0.24em] text-white/40">Agent Hub</p>
            </div>
          </div>

          <div className="mb-7">
            <span className="inline-flex h-11 w-11 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-violet">
              <Lock className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 font-display text-2xl font-semibold tracking-[-0.03em]">Private access</h2>
            <p className="mt-1.5 text-sm text-white/45">Enter the hub password from your private settings file.</p>
          </div>

          <form onSubmit={submit} className="space-y-4">
            <div>
              <label htmlFor="hub-password" className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45">
                Password
              </label>
              <input
                id="hub-password"
                type="password"
                autoComplete="current-password"
                autoFocus
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter password"
                className="w-full rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-sm text-white placeholder-white/25 outline-none transition focus:border-electric/70 focus:bg-white/[0.05]"
              />
            </div>
            {error ? (
              <p className="rounded-xl border border-rose-400/20 bg-rose-400/10 px-3.5 py-2.5 text-sm text-rose-200" role="alert">
                {error}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={busy || !password}
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-electric via-violet to-sky px-4 py-3 text-sm font-semibold text-white shadow-[0_14px_40px_-16px_rgba(109,91,255,0.9)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : null}
              {busy ? "Checking…" : "Open control room"}
              {!busy ? <ArrowRight className="h-4 w-4" aria-hidden="true" /> : null}
            </button>
          </form>

          <p className="mt-5 text-xs leading-relaxed text-white/35">
            This hub is private. In production, set <code className="rounded bg-white/[0.06] px-1 py-0.5 text-white/55">HUB_PASSWORD</code> to a
            long random value before you deploy it.
          </p>
        </div>
      </div>
    </div>
  );
}
