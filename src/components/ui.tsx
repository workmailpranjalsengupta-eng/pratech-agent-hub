import type { ReactNode } from "react";

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2.5 text-sm text-white placeholder-white/30 outline-none transition focus:border-electric/70 focus:bg-white/[0.05]";

export const labelClass = "mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.14em] text-white/45";

export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-electric via-violet to-sky px-4 py-2.5 text-sm font-semibold text-white shadow-[0_10px_30px_-12px_rgba(109,91,255,0.8)] transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";

export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-2.5 text-sm font-semibold text-white/80 transition hover:border-white/20 hover:bg-white/[0.06] hover:text-white disabled:cursor-not-allowed disabled:opacity-50";

export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-rose-400/20 bg-rose-400/10 px-3 py-2 text-xs font-semibold text-rose-200 transition hover:bg-rose-400/20 disabled:opacity-50";

export function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-white/[0.08] bg-white/[0.025] ${className}`}>{children}</div>;
}

type Tone = "neutral" | "blue" | "violet" | "amber" | "green" | "red";

const TONES: Record<Tone, string> = {
  neutral: "border-white/10 bg-white/[0.05] text-white/65",
  blue: "border-sky/25 bg-sky/10 text-sky",
  violet: "border-violet/25 bg-violet/10 text-violet",
  amber: "border-amber/25 bg-amber/10 text-amber",
  green: "border-emerald/25 bg-emerald/10 text-emerald",
  red: "border-rose-400/25 bg-rose-400/10 text-rose-200",
};

export function Badge({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.12em] ${TONES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

export function Notice({
  children,
  tone = "neutral",
  className = "",
}: {
  children: ReactNode;
  tone?: Tone;
  className?: string;
}) {
  const styles: Record<Tone, string> = {
    neutral: "border-white/10 bg-white/[0.03] text-white/65",
    blue: "border-sky/20 bg-sky/[0.07] text-sky/90",
    violet: "border-violet/20 bg-violet/[0.07] text-violet/90",
    amber: "border-amber/20 bg-amber/[0.07] text-amber/90",
    green: "border-emerald/20 bg-emerald/[0.07] text-emerald/90",
    red: "border-rose-400/20 bg-rose-400/[0.07] text-rose-200",
  };
  return <div className={`rounded-xl border px-3.5 py-2.5 text-sm ${styles[tone]} ${className}`}>{children}</div>;
}

export function PageHeading({
  kicker,
  title,
  subtitle,
  right,
}: {
  kicker: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-violet/80">{kicker}</p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.035em] text-white sm:text-4xl">{title}</h1>
        {subtitle ? <p className="mt-2 max-w-2xl text-sm text-white/50">{subtitle}</p> : null}
      </div>
      {right ? <div className="flex flex-wrap items-center gap-2">{right}</div> : null}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  text,
  action,
}: {
  icon?: ReactNode;
  title: string;
  text: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 bg-white/[0.015] px-6 py-10 text-center">
      {icon ? <div className="mb-3 text-white/35">{icon}</div> : null}
      <p className="font-display text-lg font-medium tracking-[-0.02em] text-white/90">{title}</p>
      <p className="mt-1.5 max-w-md text-sm text-white/45">{text}</p>
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
