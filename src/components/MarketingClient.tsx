"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  Copy,
  Inbox,
  Instagram,
  Loader2,
  Mail,
  Megaphone,
  MessageCircle,
  Sparkles,
} from "lucide-react";
import type { Approval, Channel, DB, RuntimeFlags } from "@/lib/types";
import { callAction, fetchState } from "@/lib/client";
import { formatDateTime, truncate } from "@/lib/format";
import {
  Badge,
  Card,
  EmptyState,
  Notice,
  PageHeading,
  btnGhost,
  btnPrimary,
  inputClass,
  labelClass,
} from "@/components/ui";

type Toast = { tone: "ok" | "error" | "info"; text: string };

export default function MarketingClient({
  initialDb,
  flags,
}: {
  initialDb: DB;
  flags: RuntimeFlags;
}) {
  const [db, setDb] = useState<DB>(initialDb);
  const [leadId, setLeadId] = useState(initialDb.leads[0]?.id || "");
  const [channel, setChannel] = useState<Channel>("email");
  const [kind, setKind] = useState<"outreach" | "followup">("outreach");
  const [goal, setGoal] = useState("");
  const [busyOutreach, setBusyOutreach] = useState(false);
  const [topic, setTopic] = useState("");
  const [busyContent, setBusyContent] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [lastApproval, setLastApproval] = useState<Approval | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchState();
      setDb(next.db);
      if (!next.db.leads.some((lead) => lead.id === leadId)) {
        setLeadId(next.db.leads[0]?.id || "");
      }
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not refresh data." });
    }
  }, [leadId]);

  const selectedLead = useMemo(() => db.leads.find((lead) => lead.id === leadId), [db.leads, leadId]);
  const contentDrafts = useMemo(
    () => db.approvals.filter((approval) => approval.kind === "content").slice(0, 8),
    [db.approvals],
  );
  const pendingCount = db.approvals.filter((approval) => approval.status === "draft").length;

  async function createOutreach(event: React.FormEvent) {
    event.preventDefault();
    if (!leadId || busyOutreach) return;
    setBusyOutreach(true);
    setToast(null);
    setLastApproval(null);
    try {
      const res = await callAction<{ message?: string; approval?: Approval }>({
        type: "marketing.outreach",
        leadId,
        channel,
        kind,
        goal,
      });
      await refresh();
      if (res.approval) setLastApproval(res.approval);
      setToast({ tone: "ok", text: res.message || "Draft added to Approvals." });
      setGoal("");
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not create draft." });
    } finally {
      setBusyOutreach(false);
    }
  }

  async function createContent(event: React.FormEvent) {
    event.preventDefault();
    if (busyContent) return;
    setBusyContent(true);
    setToast(null);
    try {
      const res = await callAction<{ message?: string }>({ type: "marketing.content", topic });
      await refresh();
      setToast({ tone: "ok", text: res.message || "Content ideas added to Approvals." });
      setTopic("");
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not create content ideas." });
    } finally {
      setBusyContent(false);
    }
  }

  async function copyBody(approval: Approval) {
    try {
      const text = approval.subject ? `${approval.subject}\n\n${approval.body}` : approval.body;
      await navigator.clipboard.writeText(text);
      setCopiedId(approval.id);
      window.setTimeout(() => setCopiedId(null), 1600);
    } catch {
      setToast({ tone: "error", text: "Could not copy. Open Approvals and copy it there." });
    }
  }

  return (
    <div>
      <PageHeading
        kicker="Marketing agent"
        title="Marketing workspace"
        subtitle="Write personal outreach for a lead or fresh content ideas for PRATECH. Every draft goes to Approvals first. Nothing sends or posts by itself."
        right={
          <>
            <Badge tone={flags.ai ? "green" : "amber"}>
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              {flags.ai ? "AI connected" : "Template mode"}
            </Badge>
            <Link href="/approvals" className={`${btnGhost} !px-3.5 !py-2 !text-xs`}>
              <Inbox className="h-3.5 w-3.5" aria-hidden="true" />
              Approvals ({pendingCount})
            </Link>
          </>
        }
      />

      {toast ? (
        <div className="mb-5">
          <Notice tone={toast.tone === "ok" ? "green" : toast.tone === "error" ? "red" : "blue"} className="flex items-start justify-between gap-3">
            <span>{toast.text}</span>
            <div className="flex shrink-0 items-center gap-3">
              <Link href="/approvals" className="text-xs font-semibold underline underline-offset-2">
                Open Approvals
              </Link>
              <button type="button" onClick={() => setToast(null)} className="text-xs opacity-60 hover:opacity-100">Dismiss</button>
            </div>
          </Notice>
        </div>
      ) : null}

      <div className="grid gap-5 xl:grid-cols-[1.02fr_0.98fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Mail className="h-4 w-4 text-violet" aria-hidden="true" />
            <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Lead outreach writer</h2>
          </div>

          {db.leads.length === 0 ? (
            <EmptyState
              icon={<Megaphone className="h-6 w-6" aria-hidden="true" />}
              title="No leads to write to yet"
              text="Find a few leads first. They will appear in this dropdown."
              action={
                <Link href="/leads" className={btnPrimary}>
                  Open Lead Finder
                </Link>
              }
            />
          ) : (
            <form onSubmit={createOutreach} className="space-y-4">
              <div>
                <label htmlFor="marketing-lead" className={labelClass}>Lead</label>
                <select id="marketing-lead" value={leadId} onChange={(event) => setLeadId(event.target.value)} className={inputClass}>
                  {db.leads.map((lead) => (
                    <option key={lead.id} value={lead.id}>
                      {lead.business} · {lead.city} {lead.email ? "· has email" : lead.phone ? "· has phone" : "· no contact detail"}
                    </option>
                  ))}
                </select>
              </div>

              {selectedLead ? (
                <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-3.5 text-xs">
                  <p className="font-medium text-white/80">{selectedLead.business}</p>
                  <p className="mt-1 text-white/40">{selectedLead.category} · {selectedLead.city}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-white/50">
                    <span>{selectedLead.email || "No public email"}</span>
                    <span>{selectedLead.phone || "No public phone"}</span>
                  </div>
                  {channel === "email" && !selectedLead.email ? (
                    <p className="mt-2 flex items-start gap-1.5 text-amber/80">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      No public email. You can still make the draft and paste it into their website form.
                    </p>
                  ) : null}
                  {channel === "whatsapp" && !selectedLead.phone ? (
                    <p className="mt-2 flex items-start gap-1.5 text-amber/80">
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      No public phone number. You can still copy the draft through another channel.
                    </p>
                  ) : null}
                </div>
              ) : null}

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className={labelClass}>Channel</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setChannel("email")}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                        channel === "email" ? "border-violet/45 bg-violet/15 text-white" : "border-white/10 bg-white/[0.02] text-white/50 hover:text-white"
                      }`}
                    >
                      <Mail className="h-4 w-4" aria-hidden="true" /> Email
                    </button>
                    <button
                      type="button"
                      onClick={() => setChannel("whatsapp")}
                      className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition ${
                        channel === "whatsapp" ? "border-emerald/45 bg-emerald/10 text-white" : "border-white/10 bg-white/[0.02] text-white/50 hover:text-white"
                      }`}
                    >
                      <MessageCircle className="h-4 w-4" aria-hidden="true" /> WhatsApp
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="marketing-kind" className={labelClass}>Purpose</label>
                  <select id="marketing-kind" value={kind} onChange={(event) => setKind(event.target.value as "outreach" | "followup")} className={inputClass}>
                    <option value="outreach">First outreach</option>
                    <option value="followup">Follow-up</option>
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="marketing-goal" className={labelClass}>One angle or idea (optional)</label>
                <textarea
                  id="marketing-goal"
                  value={goal}
                  onChange={(event) => setGoal(event.target.value)}
                  rows={3}
                  maxLength={400}
                  placeholder="Example: a simple page that makes table bookings easy by WhatsApp."
                  className={`${inputClass} resize-y`}
                />
                <p className="mt-1.5 text-[11px] text-white/30">Leave this empty and the agent will use a clear, general website idea.</p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <button type="submit" disabled={busyOutreach || !leadId} className={btnPrimary}>
                  {busyOutreach ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                  {busyOutreach ? "Writing…" : "Generate draft"}
                </button>
                <span className="text-xs text-white/35">The draft is saved in Approvals, not sent.</span>
              </div>
            </form>
          )}

          {lastApproval ? (
            <div className="mt-5 rounded-2xl border border-white/[0.08] bg-[#080B13] p-4">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/40">Latest draft</p>
                <Badge tone={lastApproval.mode === "ai" ? "green" : "amber"}>
                  {lastApproval.mode === "ai" ? "AI draft" : "Template draft"}
                </Badge>
              </div>
              {lastApproval.subject ? (
                <p className="text-sm font-medium text-white/90">{lastApproval.subject}</p>
              ) : null}
              <pre className="mt-2 max-h-64 overflow-y-auto whitespace-pre-wrap break-words font-sans text-sm leading-relaxed text-white/60">
                {lastApproval.body}
              </pre>
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => copyBody(lastApproval)} className={`${btnGhost} !px-3.5 !py-2 !text-xs`}>
                  {copiedId === lastApproval.id ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <Copy className="h-3.5 w-3.5" aria-hidden="true" />}
                  {copiedId === lastApproval.id ? "Copied" : "Copy draft"}
                </button>
                <Link href="/approvals" className={`${btnGhost} !px-3.5 !py-2 !text-xs`}>
                  Review in Approvals
                </Link>
              </div>
            </div>
          ) : null}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-4 flex items-center gap-2">
              <Instagram className="h-4 w-4 text-violet" aria-hidden="true" />
              <h2 className="font-display text-lg font-medium tracking-[-0.02em]">PRATECH content studio</h2>
            </div>
            <p className="text-sm leading-relaxed text-white/50">
              Give one topic. The agent writes three Instagram post ideas and one email idea for PRATECH.
            </p>
            <form onSubmit={createContent} className="mt-4 space-y-3">
              <div>
                <label htmlFor="content-topic" className={labelClass}>Topic</label>
                <input
                  id="content-topic"
                  value={topic}
                  onChange={(event) => setTopic(event.target.value)}
                  maxLength={100}
                  placeholder="e.g. why small businesses need a fast mobile site"
                  className={inputClass}
                />
              </div>
              <button type="submit" disabled={busyContent || topic.trim().length < 2} className={btnPrimary}>
                {busyContent ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
                {busyContent ? "Writing…" : "Generate content ideas"}
              </button>
            </form>
            <p className="mt-3 text-[11px] leading-relaxed text-white/30">
              Content ideas go to Approvals too. You copy and post them yourself. The hub does not connect to Instagram.
            </p>
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Content drafts</h2>
              <Link href="/approvals" className="text-xs font-medium text-violet/80 transition hover:text-violet">View in Approvals</Link>
            </div>
            {contentDrafts.length === 0 ? (
              <p className="rounded-xl border border-dashed border-white/10 px-4 py-6 text-center text-sm text-white/40">
                No content ideas yet.
              </p>
            ) : (
              <ul className="space-y-2.5">
                {contentDrafts.map((approval) => (
                  <li key={approval.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-white/85">{approval.title}</p>
                        <p className="mt-0.5 text-[11px] text-white/35">
                          {formatDateTime(approval.createdAt)} · {approval.mode === "ai" ? "AI draft" : "Template draft"} · {approval.status}
                        </p>
                      </div>
                      <button type="button" onClick={() => copyBody(approval)} className={`${btnGhost} !px-2.5 !py-1.5 !text-[11px]`}>
                        {copiedId === approval.id ? <Check className="h-3 w-3" aria-hidden="true" /> : <Copy className="h-3 w-3" aria-hidden="true" />}
                        {copiedId === approval.id ? "Copied" : "Copy"}
                      </button>
                    </div>
                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-white/40">{truncate(approval.body, 150)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}
