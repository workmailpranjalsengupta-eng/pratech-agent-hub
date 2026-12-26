"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Inbox,
  Instagram,
  Loader2,
  Mail,
  MessageCircle,
  Pencil,
  RotateCcw,
  Send,
  Trash2,
  X,
  XCircle,
} from "lucide-react";
import type { Approval, ApprovalStatus, DB, RuntimeFlags } from "@/lib/types";
import { callAction, fetchState } from "@/lib/client";
import { formatDateTime, truncate } from "@/lib/format";
import {
  Badge,
  Card,
  EmptyState,
  Notice,
  PageHeading,
  btnDanger,
  btnGhost,
  btnPrimary,
  inputClass,
  labelClass,
} from "@/components/ui";

type Toast = { tone: "ok" | "error" | "info"; text: string };
type Tab = "pending" | "approved" | "all";

const KIND_LABEL: Record<Approval["kind"], string> = {
  outreach: "Outreach",
  followup: "Follow-up",
  reminder: "Reminder",
  content: "Content",
};

const KIND_TONE: Record<Approval["kind"], "blue" | "violet" | "amber" | "green"> = {
  outreach: "blue",
  followup: "violet",
  reminder: "amber",
  content: "green",
};

function ChannelIcon({ channel }: { channel: Approval["channel"] }) {
  if (channel === "email") return <Mail className="h-3.5 w-3.5" aria-hidden="true" />;
  if (channel === "whatsapp") return <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />;
  return <Instagram className="h-3.5 w-3.5" aria-hidden="true" />;
}

function recipientLine(approval: Approval): string {
  if (approval.kind === "content") return "PRATECH content · copy and post it yourself";
  if (approval.recipientName && approval.recipientEmail) return `${approval.recipientName} · ${approval.recipientEmail}`;
  if (approval.recipientName && approval.recipientPhone) return `${approval.recipientName} · ${approval.recipientPhone}`;
  if (approval.recipientName) return `${approval.recipientName} · no contact detail saved`;
  return "No recipient saved";
}

export default function ApprovalsClient({
  initialDb,
  initialFlags,
}: {
  initialDb: DB;
  initialFlags: RuntimeFlags;
}) {
  const [db, setDb] = useState<DB>(initialDb);
  const [flags, setFlags] = useState<RuntimeFlags>(initialFlags);
  const [tab, setTab] = useState<Tab>("pending");
  const [busySign, setBusySign] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editSubject, setEditSubject] = useState("");
  const [editBody, setEditBody] = useState("");

  const refresh = useCallback(async () => {
    try {
      const next = await fetchState();
      setDb(next.db);
      setFlags(next.flags);
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not refresh data." });
    }
  }, []);

  const counts = useMemo(
    () => ({
      pending: db.approvals.filter((approval) => approval.status === "draft").length,
      approved: db.approvals.filter((approval) => approval.status === "approved").length,
      all: db.approvals.length,
    }),
    [db.approvals],
  );

  const visible = useMemo(() => {
    if (tab === "pending") return db.approvals.filter((approval) => approval.status === "draft");
    if (tab === "approved") return db.approvals.filter((approval) => approval.status === "approved");
    return db.approvals;
  }, [db.approvals, tab]);

  async function act(sign: string, body: Record<string, unknown>, okText: string, after?: () => void) {
    if (busySign) return;
    setBusySign(sign);
    setToast(null);
    try {
      const res = await callAction<{ message?: string }>(body);
      await refresh();
      if (after) after();
      setToast({ tone: "ok", text: res.message || okText });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Something went wrong." });
    } finally {
      setBusySign(null);
    }
  }

  function startEdit(approval: Approval) {
    setEditingId(approval.id);
    setEditSubject(approval.subject || "");
    setEditBody(approval.body);
  }

  async function saveEdit(approval: Approval) {
    await act(
      `${approval.id}:edit`,
      {
        type: "approvals.update",
        id: approval.id,
        patch: { subject: approval.subject !== undefined ? editSubject : undefined, body: editBody },
      },
      "Draft saved.",
      () => setEditingId(null),
    );
  }

  function setStatus(approval: Approval, status: ApprovalStatus) {
    const okText =
      status === "approved"
        ? "Approved. Send it from your email app, WhatsApp, or with the Send email button if connected."
        : status === "rejected"
          ? "Draft rejected. Nothing was sent."
          : status === "sent"
            ? "Marked as done."
            : "Moved back to pending.";
    const sign = status === "sent" ? `${approval.id}:sent` : `${approval.id}:${status}`;
    void act(sign, { type: "approvals.update", id: approval.id, patch: { status } }, okText, () => {
      if (editingId === approval.id) setEditingId(null);
    });
  }

  function sendEmail(approval: Approval) {
    void act(`${approval.id}:send`, { type: "approvals.send", id: approval.id }, "Email sent.");
  }

  function remove(approval: Approval) {
    if (!window.confirm(`Delete this draft: "${approval.title}"? This cannot be undone.`)) return;
    void act(`${approval.id}:delete`, { type: "approvals.delete", id: approval.id }, "Draft deleted.", () => {
      if (editingId === approval.id) setEditingId(null);
    });
  }

  async function copy(approval: Approval) {
    try {
      const text = approval.subject ? `${approval.subject}\n\n${approval.body}` : approval.body;
      await navigator.clipboard.writeText(text);
      setCopiedId(approval.id);
      window.setTimeout(() => setCopiedId((current) => (current === approval.id ? null : current)), 1600);
    } catch {
      setToast({ tone: "error", text: "Could not copy automatically. Select the text and copy it by hand." });
    }
  }

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeading
        kicker="Approval queue"
        title="Nothing sends without you"
        subtitle="Every outreach message, reminder and content idea waits here. Read it, edit it, then approve it. Rejected drafts never send."
        right={
          <>
            <Badge tone="amber">{counts.pending} pending</Badge>
            <Badge tone={flags.email ? "green" : "neutral"}>{flags.email ? "Email connected" : "Email off"}</Badge>
          </>
        }
      />

      {toast ? (
        <div className="mb-5">
          <Notice tone={toast.tone === "ok" ? "green" : toast.tone === "error" ? "red" : "blue"} className="flex items-start justify-between gap-3">
            <span>{toast.text}</span>
            <button type="button" onClick={() => setToast(null)} className="shrink-0 text-xs opacity-60 hover:opacity-100">Dismiss</button>
          </Notice>
        </div>
      ) : null}

      {!flags.email ? (
        <div className="mb-5">
          <Notice tone="blue">
            Email sending is not connected. After you approve a draft, use{" "}
            <span className="font-medium text-white/85">Open in email app</span> or{" "}
            <span className="font-medium text-white/85">Copy</span> to send it yourself. Add{" "}
            <code className="rounded bg-white/[0.06] px-1 py-0.5 text-xs">RESEND_API_KEY</code> and{" "}
            <code className="rounded bg-white/[0.06] px-1 py-0.5 text-xs">EMAIL_FROM</code> in your private settings to
            turn on the Send email button.
          </Notice>
        </div>
      ) : null}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {(
          [
            ["pending", `Pending (${counts.pending})`],
            ["approved", `Approved (${counts.approved})`],
            ["all", `All (${counts.all})`],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => setTab(value)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
              tab === value
                ? "border-violet/40 bg-violet/15 text-white"
                : "border-white/10 bg-white/[0.02] text-white/45 hover:text-white"
            }`}
          >
            {label}
          </button>
        ))}
        <Link href="/marketing" className="ml-auto text-xs font-medium text-violet/80 transition hover:text-violet">
          Create a new outreach draft
        </Link>
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-7 w-7" aria-hidden="true" />}
          title={tab === "pending" ? "No drafts waiting for approval" : tab === "approved" ? "No approved drafts yet" : "Nothing here yet"}
          text={
            db.approvals.length === 0
              ? "Find leads, then use Draft outreach or let an agent run. Drafts will appear here for your review."
              : tab === "pending"
                ? "Switch to All to see approved, sent and rejected drafts."
                : "Create outreach from the Lead Finder or Marketing workspace."
          }
          action={
            db.approvals.length === 0 ? (
              <Link href="/leads" className={btnPrimary}>
                Open Lead Finder
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-4">
          {visible.map((approval) => {
            const editing = editingId === approval.id;
            const isBusy = busySign !== null && busySign.startsWith(`${approval.id}:`);
            const email = approval.recipientEmail?.trim();
            const phoneDigits = (approval.recipientPhone || "").replace(/[^\d]/g, "");
            const canSendEmail = flags.email && approval.channel === "email" && Boolean(email) && Boolean(approval.subject);
            const mailto =
              email && approval.channel === "email"
                ? `mailto:${email}?subject=${encodeURIComponent(approval.subject || "")}&body=${encodeURIComponent(approval.body)}`
                : "";
            const waLink =
              phoneDigits.length >= 8 && approval.channel === "whatsapp"
                ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(approval.body)}`
                : "";
            return (
              <Card key={approval.id} className="p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={KIND_TONE[approval.kind]}>{KIND_LABEL[approval.kind]}</Badge>
                      <Badge tone="neutral">
                        <ChannelIcon channel={approval.channel} />
                        {approval.channel}
                      </Badge>
                      <Badge tone={approval.mode === "ai" ? "green" : "amber"}>
                        {approval.mode === "ai" ? "AI draft" : "Template draft"}
                      </Badge>
                      <Badge
                        tone={
                          approval.status === "draft"
                            ? "amber"
                            : approval.status === "approved"
                              ? "blue"
                              : approval.status === "sent"
                                ? "green"
                                : "red"
                        }
                      >
                        {approval.status}
                      </Badge>
                    </div>
                    <h2 className="mt-2.5 font-display text-xl font-medium tracking-[-0.025em] text-white">
                      {approval.title}
                    </h2>
                    <p className="mt-1 break-all text-xs text-white/40">
                      {truncate(recipientLine(approval), 140)} · {formatDateTime(approval.createdAt)}
                    </p>
                  </div>
                </div>

                {editing ? (
                  <div className="mt-4 space-y-3">
                    {approval.subject !== undefined ? (
                      <div>
                        <label htmlFor={`subject-${approval.id}`} className={labelClass}>Subject</label>
                        <input
                          id={`subject-${approval.id}`}
                          value={editSubject}
                          onChange={(event) => setEditSubject(event.target.value)}
                          className={inputClass}
                        />
                      </div>
                    ) : null}
                    <div>
                      <label htmlFor={`body-${approval.id}`} className={labelClass}>Message</label>
                      <textarea
                        id={`body-${approval.id}`}
                        value={editBody}
                        onChange={(event) => setEditBody(event.target.value)}
                        rows={12}
                        className={`${inputClass} resize-y font-sans leading-relaxed`}
                      />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button type="button" onClick={() => saveEdit(approval)} disabled={isBusy} className={btnPrimary}>
                        {busySign === `${approval.id}:edit` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                        Save changes
                      </button>
                      <button type="button" onClick={() => setEditingId(null)} disabled={isBusy} className={btnGhost}>
                        <X className="h-4 w-4" aria-hidden="true" />
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="mt-4">
                    {approval.subject ? (
                      <p className="mb-2 text-sm font-medium text-white/85">Subject: {approval.subject}</p>
                    ) : null}
                    <pre className="max-h-[340px] overflow-y-auto whitespace-pre-wrap break-words rounded-xl border border-white/[0.06] bg-[#080B13] p-4 font-sans text-sm leading-relaxed text-white/65">
                      {approval.body}
                    </pre>
                  </div>
                )}

                {!editing ? (
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-4">
                    {approval.status === "draft" ? (
                      <>
                        <button type="button" onClick={() => setStatus(approval, "approved")} disabled={isBusy} className={btnPrimary}>
                          {busySign === `${approval.id}:approved` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
                          Approve
                        </button>
                        <button type="button" onClick={() => startEdit(approval)} disabled={isBusy} className={btnGhost}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          Edit
                        </button>
                        <button type="button" onClick={() => copy(approval)} disabled={isBusy} className={btnGhost}>
                          {copiedId === approval.id ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                          {copiedId === approval.id ? "Copied" : "Copy"}
                        </button>
                        <button type="button" onClick={() => setStatus(approval, "rejected")} disabled={isBusy} className={`${btnDanger} !px-4 !py-2.5 !text-sm`}>
                          {busySign === `${approval.id}:rejected` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <XCircle className="h-4 w-4" aria-hidden="true" />}
                          Reject
                        </button>
                      </>
                    ) : null}

                    {approval.status === "approved" ? (
                      <>
                        {approval.kind !== "content" && mailto ? (
                          <a href={mailto} className={btnPrimary}>
                            <Mail className="h-4 w-4" aria-hidden="true" />
                            Open in email app
                          </a>
                        ) : null}
                        {waLink ? (
                          <a href={waLink} target="_blank" rel="noopener noreferrer" className={btnPrimary}>
                            <MessageCircle className="h-4 w-4" aria-hidden="true" />
                            Open WhatsApp
                          </a>
                        ) : null}
                        {approval.kind !== "content" && canSendEmail ? (
                          <button type="button" onClick={() => sendEmail(approval)} disabled={isBusy} className={btnPrimary}>
                            {busySign === `${approval.id}:send` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
                            Send email now
                          </button>
                        ) : null}
                        {approval.kind !== "content" && !canSendEmail && approval.channel === "email" && approval.recipientEmail ? (
                          <span className="text-xs text-white/35">Send email is off. Use Open in email app or Copy.</span>
                        ) : null}
                        {approval.kind !== "content" && !approval.recipientEmail && !waLink ? (
                          <span className="text-xs text-amber/80">No contact detail saved for this recipient. Copy the draft.</span>
                        ) : null}
                        <button type="button" onClick={() => copy(approval)} disabled={isBusy} className={btnGhost}>
                          {copiedId === approval.id ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                          {copiedId === approval.id ? "Copied" : "Copy"}
                        </button>
                        <button type="button" onClick={() => setStatus(approval, "sent")} disabled={isBusy} className={btnGhost}>
                          {busySign === `${approval.id}:sent` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Check className="h-4 w-4" aria-hidden="true" />}
                          {approval.kind === "content" ? "Mark as posted" : "Mark as sent"}
                        </button>
                        <button type="button" onClick={() => startEdit(approval)} disabled={isBusy} className={btnGhost}>
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                          Edit
                        </button>
                      </>
                    ) : null}

                    {approval.status === "rejected" ? (
                      <>
                        <button type="button" onClick={() => setStatus(approval, "draft")} disabled={isBusy} className={btnGhost}>
                          {busySign === `${approval.id}:draft` ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RotateCcw className="h-4 w-4" aria-hidden="true" />}
                          Restore to pending
                        </button>
                        <button type="button" onClick={() => copy(approval)} disabled={isBusy} className={btnGhost}>
                          <Copy className="h-4 w-4" aria-hidden="true" />
                          Copy
                        </button>
                      </>
                    ) : null}

                    {approval.status === "sent" ? (
                      <>
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald">
                          <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          {approval.kind === "content" ? "Marked as posted" : "Marked as sent"} {approval.sentAt ? `· ${formatDateTime(approval.sentAt)}` : ""}
                        </span>
                        <button type="button" onClick={() => copy(approval)} disabled={isBusy} className={btnGhost}>
                          {copiedId === approval.id ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
                          {copiedId === approval.id ? "Copied" : "Copy"}
                        </button>
                      </>
                    ) : null}

                    <button
                      type="button"
                      onClick={() => remove(approval)}
                      disabled={isBusy}
                      className="ml-auto inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs text-white/30 transition hover:bg-rose-400/10 hover:text-rose-200 disabled:opacity-40"
                      aria-label={`Delete ${approval.title}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      Delete
                    </button>
                  </div>
                ) : null}

                {approval.status === "approved" && approval.kind !== "content" && approval.channel === "whatsapp" && !waLink ? (
                  <p className="mt-3 text-xs text-amber/80">No phone number saved. Add one or copy the message.</p>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-6">
        <Notice tone="neutral">
          <span className="font-medium text-white/75">Honesty rule:</span> agents only write from saved facts and public
          listings. They never add fake reviews, awards or results. Read each draft before you send it.
        </Notice>
      </div>
    </div>
  );
}
