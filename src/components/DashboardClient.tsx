"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  CheckCircle2,
  Clock3,
  FileText,
  Inbox,
  Loader2,
  Megaphone,
  Play,
  Radar,
  Sparkles,
  Users,
} from "lucide-react";
import type { AgentKey, DB, RuntimeFlags } from "@/lib/types";
import { AGENT_META } from "@/lib/agents";
import { callAction, fetchState } from "@/lib/client";
import { formatDateTime, truncate } from "@/lib/format";
import { Badge, Card, Notice, btnGhost, btnPrimary } from "@/components/ui";
import ThreeRoom from "@/components/ThreeRoom";

type Toast = { tone: "ok" | "error" | "info"; text: string };

export default function DashboardClient({
  initialDb,
  initialFlags,
}: {
  initialDb: DB;
  initialFlags: RuntimeFlags;
}) {
  const [db, setDb] = useState<DB>(initialDb);
  const [flags, setFlags] = useState<RuntimeFlags>(initialFlags);
  const [selected, setSelected] = useState<AgentKey>("leads");
  const [busyAgent, setBusyAgent] = useState<AgentKey | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchState();
      setDb(next.db);
      setFlags(next.flags);
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not refresh data." });
    }
  }, []);

  const counts = useMemo<Record<AgentKey, number>>(() => {
    const pending = db.approvals.filter((approval) => approval.status === "draft");
    return {
      leads: db.leads.length,
      marketing: pending.filter((approval) => approval.kind === "outreach" || approval.kind === "followup" || approval.kind === "content").length,
      clients: db.clients.length,
      sites: db.sites.length,
    };
  }, [db]);

  const enabled = useMemo<Record<AgentKey, boolean>>(() => {
    const map: Record<AgentKey, boolean> = { leads: false, marketing: false, clients: false, sites: false };
    for (const agent of db.agents) map[agent.key] = agent.enabled;
    return map;
  }, [db.agents]);

  const pendingApprovals = useMemo(() => db.approvals.filter((approval) => approval.status === "draft"), [db.approvals]);
  const newLeads = useMemo(() => db.leads.filter((lead) => lead.status === "new").length, [db.leads]);

  async function runAgent(key: AgentKey) {
    if (busyAgent) return;
    setBusyAgent(key);
    setToast(null);
    try {
      const res = await callAction<{ message?: string }>({ type: "agents.run", key });
      await refresh();
      setToast({ tone: "ok", text: res.message || `${AGENT_META[key].name} finished its run.` });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Agent run failed." });
    } finally {
      setBusyAgent(null);
    }
  }

  const selectedMeta = AGENT_META[selected];
  const selectedConfig = db.agents.find((agent) => agent.key === selected);
  const selectedCount = counts[selected];
  const runLabel: Record<AgentKey, string> = {
    leads: "Find new leads",
    marketing: "Draft outreach",
    clients: "Draft due reminders",
    sites: "Build a site draft",
  };

  return (
    <div>
      <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.22em] text-violet/80">PRATECH Agent Hub</p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-[-0.035em] sm:text-4xl">Control Room</h1>
          <p className="mt-2 max-w-2xl text-sm text-white/50">
            Four agents, one workflow. They find, draft and organise. You approve every message before it leaves.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={flags.ai ? "green" : "amber"}>
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            {flags.ai ? "AI connected" : "Template mode"}
          </Badge>
          <Badge tone={flags.email ? "green" : "neutral"}>{flags.email ? "Email connected" : "Email off"}</Badge>
          <Badge tone={flags.scheduler ? "green" : "neutral"}>{flags.scheduler ? "Scheduler ready" : "Scheduler off"}</Badge>
        </div>
      </div>

      {toast ? (
        <div className="mb-5">
          <Notice tone={toast.tone === "ok" ? "green" : toast.tone === "error" ? "red" : "blue"} className="flex items-start justify-between gap-3">
            <span>{toast.text}</span>
            <button type="button" onClick={() => setToast(null)} className="shrink-0 text-xs opacity-60 hover:opacity-100">
              Dismiss
            </button>
          </Notice>
        </div>
      ) : null}

      {!flags.ai ? (
        <div className="mb-5">
          <Notice tone="blue">
            <span className="font-semibold">Template mode.</span> The agents work now with built-in templates and real
            public map data. Connect an AI account in{" "}
            <Link href="/settings" className="underline decoration-white/30 underline-offset-2 hover:text-white">
              Settings
            </Link>{" "}
            to switch the writing to AI.
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <div className="relative h-[430px] overflow-hidden rounded-3xl border border-white/[0.08] bg-[#060810] sm:h-[500px] xl:h-[540px]">
            <ThreeRoom selected={selected} onSelect={setSelected} counts={counts} enabled={enabled} />
            <div className="pointer-events-none absolute left-4 top-4 flex items-center gap-2 rounded-full border border-white/10 bg-[#0A0D16]/80 px-3 py-1.5 backdrop-blur">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald/60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald" />
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-white/65">3D workflow</span>
            </div>
            <div className="pointer-events-none absolute right-4 top-4 rounded-full border border-white/10 bg-[#0A0D16]/80 px-3 py-1.5 text-[10px] font-medium uppercase tracking-[0.14em] text-white/45 backdrop-blur">
              Drag to rotate · Click a node
            </div>
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#060810] to-transparent" />
            <div className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center">
              <span className="rounded-full border border-white/10 bg-[#0A0D16]/75 px-3 py-1.5 text-[11px] text-white/45 backdrop-blur">
                {selectedMeta.name} selected · {selectedCount} {selected === "clients" ? "clients" : "items"}
              </span>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              icon={<Radar className="h-4 w-4 text-sky" aria-hidden="true" />}
              label="Leads found"
              value={db.leads.length}
              hint={`${newLeads} new`}
              href="/leads"
            />
            <StatCard
              icon={<Inbox className="h-4 w-4 text-violet" aria-hidden="true" />}
              label="Waiting for approval"
              value={pendingApprovals.length}
              hint="Nothing sent yet"
              href="/approvals"
            />
            <StatCard
              icon={<Users className="h-4 w-4 text-amber" aria-hidden="true" />}
              label="Clients tracked"
              value={db.clients.length}
              hint={`${db.projects.length} projects`}
              href="/clients"
            />
            <StatCard
              icon={<FileText className="h-4 w-4 text-emerald" aria-hidden="true" />}
              label="Site drafts"
              value={db.sites.length}
              hint="Ready to preview"
              href="/sites"
            />
          </div>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Recent activity</h2>
                <p className="mt-0.5 text-xs text-white/40">The latest agent runs and actions.</p>
              </div>
              <Clock3 className="h-4 w-4 text-white/25" aria-hidden="true" />
            </div>
            {db.activity.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 px-4 py-7 text-center text-sm text-white/40">
                No agent runs yet. Select a node above and press its run button.
              </div>
            ) : (
              <ul className="divide-y divide-white/[0.06]">
                {db.activity.slice(0, 9).map((item) => (
                  <li key={item.id} className="flex items-start gap-3 py-2.5 first:pt-0 last:pb-0">
                    <span
                      className="mt-1.5 h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: AGENT_META[item.agent].hex }}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-white/75">{item.message}</p>
                      <p className="mt-0.5 text-[11px] text-white/35">
                        {AGENT_META[item.agent].name} · {formatDateTime(item.createdAt)}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="relative overflow-hidden p-5">
            <div
              className="pointer-events-none absolute -right-16 -top-20 h-48 w-48 rounded-full blur-3xl"
              style={{ backgroundColor: `${selectedMeta.hex}33` }}
            />
            <div className="relative">
              <div className="flex items-center gap-2">
                <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: selectedMeta.hex }} />
                <span className="text-[10px] font-semibold uppercase tracking-[0.2em]" style={{ color: selectedMeta.hex }}>
                  {selectedMeta.role}
                </span>
              </div>
              <h2 className="mt-3 font-display text-2xl font-semibold tracking-[-0.03em]">{selectedMeta.name}</h2>
              <p className="mt-2.5 text-sm leading-relaxed text-white/55">{selectedMeta.description}</p>

              <div className="mt-5 grid grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">Schedule</p>
                  <p className="mt-1 text-sm font-medium text-white/85">
                    {selectedConfig?.enabled ? `Every ${selectedConfig.intervalMinutes} min` : "Manual only"}
                  </p>
                </div>
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35">Last run</p>
                  <p className="mt-1 text-sm font-medium text-white/85">{formatDateTime(selectedConfig?.lastRunAt)}</p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <button
                  type="button"
                  onClick={() => runAgent(selected)}
                  disabled={busyAgent !== null}
                  className={btnPrimary}
                >
                  {busyAgent === selected ? (
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Play className="h-4 w-4" aria-hidden="true" />
                  )}
                  {busyAgent === selected ? "Working…" : runLabel[selected]}
                </button>
                <Link href={selectedMeta.workspace} className={btnGhost}>
                  {selectedMeta.cta}
                  <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                </Link>
              </div>

              {selected === "sites" ? (
                <p className="mt-3 text-xs leading-relaxed text-white/35">
                  Site drafts use the built-in template builder. AI refinement can be added after an AI account is connected.
                </p>
              ) : null}
              {selected === "leads" ? (
                <p className="mt-3 text-xs leading-relaxed text-white/35">
                  Searches public OpenStreetMap business listings. Use the Lead Finder page to choose a city and category.
                  It uses your last search here.
                </p>
              ) : null}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Approval queue</h2>
              <Link href="/approvals" className="text-xs font-medium text-violet/80 transition hover:text-violet">
                View all
              </Link>
            </div>
            {pendingApprovals.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-white/40">
                No drafts waiting for approval.
              </p>
            ) : (
              <ul className="space-y-2">
                {pendingApprovals.slice(0, 4).map((approval) => (
                  <li key={approval.id}>
                    <Link
                      href="/approvals"
                      className="flex items-start gap-3 rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3 transition hover:border-white/15 hover:bg-white/[0.04]"
                    >
                      <span className="mt-0.5 text-violet">
                        {approval.kind === "content" ? (
                          <Megaphone className="h-4 w-4" aria-hidden="true" />
                        ) : approval.kind === "reminder" ? (
                          <Users className="h-4 w-4" aria-hidden="true" />
                        ) : (
                          <Inbox className="h-4 w-4" aria-hidden="true" />
                        )}
                      </span>
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-white/85">{approval.title}</span>
                        <span className="mt-0.5 block text-[11px] text-white/35">
                          {approval.kind} · {approval.mode === "ai" ? "AI draft" : "Template draft"}
                        </span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-2 flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald" aria-hidden="true" />
              <h2 className="font-display text-lg font-medium tracking-[-0.02em]">How it works</h2>
            </div>
            <ol className="mt-2 space-y-2.5 text-sm text-white/50">
              <li><span className="font-medium text-white/80">1. Find.</span> The Lead Finder adds businesses with public contact details.</li>
              <li><span className="font-medium text-white/80">2. Draft.</span> Marketing writes an outreach message. It lands in Approvals.</li>
              <li><span className="font-medium text-white/80">3. Approve.</span> You check the words, then open or send the message.</li>
              <li><span className="font-medium text-white/80">4. Manage.</span> Client Manager tracks deadlines, invoices and reminders.</li>
              <li><span className="font-medium text-white/80">5. Build.</span> Site Builder turns a lead into a one-page draft.</li>
            </ol>
          </Card>
        </div>
      </div>
    </div>
  );
}

function StatCard({
  icon,
  label,
  value,
  hint,
  href,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint: string;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="group rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4 transition hover:border-white/[0.16] hover:bg-white/[0.04]"
    >
      <div className="flex items-center justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.04]">{icon}</span>
        <ArrowUpRight className="h-4 w-4 text-white/20 transition group-hover:text-white/55" aria-hidden="true" />
      </div>
      <p className="mt-3 font-display text-3xl font-semibold tracking-[-0.04em]">{value}</p>
      <p className="mt-1 text-xs font-medium text-white/55">{truncate(label, 30)}</p>
      <p className="mt-0.5 text-[11px] text-white/30">{hint}</p>
    </Link>
  );
}
