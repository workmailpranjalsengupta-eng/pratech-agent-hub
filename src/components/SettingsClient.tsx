
"use client";

import { useCallback, useMemo, useState } from "react";
import {
  AlertTriangle,
  BrainCircuit,
  CheckCircle2,
  Clock3,
  Database,
  Loader2,
  Mail,
  Play,
  Save,
  ShieldCheck,
  TimerReset,
} from "lucide-react";
import type { AgentKey, DB, RuntimeFlags } from "@/lib/types";
import { AGENT_META } from "@/lib/agents";
import { callAction, fetchState } from "@/lib/client";
import { formatDateTime } from "@/lib/format";
import {
  Badge,
  Card,
  Notice,
  PageHeading,
  btnGhost,
  btnPrimary,
  inputClass,
} from "@/components/ui";

type Toast = { tone: "ok" | "error" | "info"; text: string };
type Draft = { key: AgentKey; enabled: boolean; intervalMinutes: number };

const INTERVAL_OPTIONS = [
  { value: 15, label: "Every 15 minutes" },
  { value: 30, label: "Every 30 minutes" },
  { value: 60, label: "Every hour" },
  { value: 180, label: "Every 3 hours" },
  { value: 360, label: "Every 6 hours" },
  { value: 720, label: "Every 12 hours" },
  { value: 1440, label: "Every day" },
  { value: 10080, label: "Every week" },
];

function EnvRow({ name, value }: { name: string; value: string }) {
  return (
    <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-white/[0.06] py-2 last:border-b-0 last:pb-0">
      <code className="text-xs font-medium text-violet/90">{name}</code>
      <span className="text-right text-xs text-white/45">{value}</span>
    </div>
  );
}

export default function SettingsClient({
  initialDb,
  initialFlags,
}: {
  initialDb: DB;
  initialFlags: RuntimeFlags;
}) {
  const [db, setDb] = useState<DB>(initialDb);
  const [flags, setFlags] = useState<RuntimeFlags>(initialFlags);
  const [drafts, setDrafts] = useState<Draft[]>(
    initialDb.agents.map((agent) => ({
      key: agent.key,
      enabled: agent.enabled,
      intervalMinutes: agent.intervalMinutes,
    })),
  );
  const [toast, setToast] = useState<Toast | null>(null);
  const [busySign, setBusySign] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchState();
      setDb(next.db);
      setFlags(next.flags);
      setDrafts(
        next.db.agents.map((agent) => ({
          key: agent.key,
          enabled: agent.enabled,
          intervalMinutes: agent.intervalMinutes,
        })),
      );
    } catch (error) {
      setToast({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not refresh settings.",
      });
    }
  }, []);

  const savedByKey = useMemo(() => {
    const map = new Map<AgentKey, Draft>();
    for (const agent of db.agents) {
      map.set(agent.key, {
        key: agent.key,
        enabled: agent.enabled,
        intervalMinutes: agent.intervalMinutes,
      });
    }
    return map;
  }, [db.agents]);

  function updateDraft(key: AgentKey, patch: Partial<Draft>) {
    setDrafts((prev) =>
      prev.map((item) =>
        item.key === key ? { ...item, ...patch } : item,
      ),
    );
  }

  async function saveAgent(draft: Draft) {
    if (busySign) return;
    setBusySign(`${draft.key}:save`);
    setToast(null);

    try {
      const res = await callAction<{ message?: string }>({
        type: "agents.config",
        config: {
          key: draft.key,
          enabled: draft.enabled,
          intervalMinutes: draft.intervalMinutes,
        },
      });

      await refresh();
      setToast({
        tone: "ok",
        text: res.message || "Schedule saved.",
      });
    } catch (error) {
      setToast({
        tone: "error",
        text: error instanceof Error ? error.message : "Could not save schedule.",
      });
    } finally {
      setBusySign(null);
    }
  }

  async function runDueNow() {
    if (busySign) return;
    setBusySign("scheduler");
    setToast(null);

    try {
      const res = await callAction<{
        ran?: { key: AgentKey; message: string }[];
        checked?: number;
      }>({
        type: "agents.run_due",
      });

      await refresh();

      const ran = res.ran || [];
      const summary =
        ran.length === 0
          ? `Checked ${res.checked ?? 0} enabled agent(s). None were due yet.`
          : `Ran ${ran.length} due agent(s): ${ran
              .map(
                (item) =>
                  `${AGENT_META[item.key].name} — ${item.message}`,
              )
              .join(" | ")}`;

      setToast({ tone: "ok", text: summary });
    } catch (error) {
      setToast({
        tone: "error",
        text: error instanceof Error ? error.message : "Scheduler check failed.",
      });
    } finally {
      setBusySign(null);
    }
  }

  return (
    <div>
      <PageHeading
        kicker="Hub settings"
        title="Connections and schedules"
        subtitle="Turn agents on a schedule, check what is connected, and see exactly what is still in template mode."
        right={
          <>
            <Badge tone={flags.ai ? "green" : "amber"}>
              {flags.ai ? "AI connected" : "Template mode"}
            </Badge>
            <Badge tone={flags.email ? "green" : "neutral"}>
              {flags.email ? "Email on" : "Email off"}
            </Badge>
            <Badge tone={flags.scheduler ? "green" : "neutral"}>
              {flags.scheduler ? "Cron secret set" : "No cron secret"}
            </Badge>
          </>
        }
      />

      {toast ? (
        <div className="mb-5">
          <Notice
            tone={
              toast.tone === "ok"
                ? "green"
                : toast.tone === "error"
                  ? "red"
                  : "blue"
            }
            className="flex items-start justify-between gap-3"
          >
            <span>{toast.text}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="shrink-0 text-xs opacity-60 hover:opacity-100"
            >
              Dismiss
            </button>
          </Notice>
        </div>
      ) : null}

      <div className="mb-5">
        <Notice tone={flags.scheduler ? "blue" : "amber"}>
          <span className="font-medium">
            24/7 scheduling is not fully verified yet.
          </span>{" "}
          Agent schedules are saved here, but automatic runs require a
          configured scheduler to call{" "}
          <code className="rounded bg-white/[0.06] px-1 py-0.5 text-xs">
            /api/cron
          </code>
          . You can manually test due agents using the button below.
          Current storage: {flags.storage}.
        </Notice>
      </div>

      <div className="grid gap-5 xl:grid-cols-[1.12fr_0.88fr]">
        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-1 flex items-center gap-2">
              <Clock3
                className="h-4 w-4 text-violet"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-medium tracking-[-0.02em]">
                Agent schedules
              </h2>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-white/40">
              Turn an agent on to let the scheduler run it when its interval is
              due. Automatic runs still create drafts for your approval.
              Nothing is sent or posted without you.
            </p>

            <div className="space-y-3">
              {drafts.map((draft) => {
                const meta = AGENT_META[draft.key];
                const saved = savedByKey.get(draft.key);
                const savedConfig = db.agents.find(
                  (agent) => agent.key === draft.key,
                );

                const dirty =
                  !saved ||
                  saved.enabled !== draft.enabled ||
                  saved.intervalMinutes !== draft.intervalMinutes;

                const options = INTERVAL_OPTIONS.some(
                  (option) => option.value === draft.intervalMinutes,
                )
                  ? INTERVAL_OPTIONS
                  : [
                      ...INTERVAL_OPTIONS,
                      {
                        value: draft.intervalMinutes,
                        label: `Every ${draft.intervalMinutes} minutes`,
                      },
                    ].sort((a, b) => a.value - b.value);

                const saving = busySign === `${draft.key}:save`;

                return (
                  <div
                    key={draft.key}
                    className="rounded-2xl border border-white/[0.07] bg-white/[0.02] p-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span
                          className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full"
                          style={{ backgroundColor: meta.hex }}
                        />
                        <div>
                          <p className="text-sm font-medium text-white/90">
                            {meta.name}
                          </p>
                          <p className="mt-0.5 text-xs text-white/40">
                            {meta.role}
                          </p>
                          <p className="mt-1 text-[11px] text-white/30">
                            Last run:{" "}
                            {formatDateTime(savedConfig?.lastRunAt)}
                          </p>
                        </div>
                      </div>

                      <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-white/60">
                        <span>
                          {draft.enabled ? "Schedule on" : "Schedule off"}
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={draft.enabled}
                          onClick={() =>
                            updateDraft(draft.key, {
                              enabled: !draft.enabled,
                            })
                          }
                          className={`relative h-6 w-11 rounded-full border transition ${
                            draft.enabled
                              ? "border-emerald/50 bg-emerald/30"
                              : "border-white/15 bg-white/[0.06]"
                          }`}
                        >
                          <span
                            className={`absolute top-0.5 h-[18px] w-[18px] rounded-full bg-white transition-all ${
                              draft.enabled ? "left-[22px]" : "left-0.5"
                            }`}
                          />
                        </button>
                      </label>
                    </div>

                    <div className="mt-3 flex flex-wrap items-end gap-2">
                      <div className="min-w-[190px] flex-1">
                        <label
                          htmlFor={`interval-${draft.key}`}
                          className="mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.14em] text-white/35"
                        >
                          Run interval
                        </label>

                        <select
                          id={`interval-${draft.key}`}
                          value={draft.intervalMinutes}
                          onChange={(event) =>
                            updateDraft(draft.key, {
                              intervalMinutes: Number(event.target.value),
                            })
                          }
                          className={inputClass}
                        >
                          {options.map((option) => (
                            <option
                              key={option.value}
                              value={option.value}
                            >
                              {option.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <button
                        type="button"
                        onClick={() => saveAgent(draft)}
                        disabled={!dirty || busySign !== null}
                        className={dirty ? btnPrimary : btnGhost}
                      >
                        {saving ? (
                          <Loader2
                            className="h-4 w-4 animate-spin"
                            aria-hidden="true"
                          />
                        ) : (
                          <Save className="h-4 w-4" aria-hidden="true" />
                        )}
                        {saving
                          ? "Saving…"
                          : dirty
                            ? "Save"
                            : "Saved"}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <div className="mb-1 flex items-center gap-2">
              <TimerReset
                className="h-4 w-4 text-sky"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-medium tracking-[-0.02em]">
                Scheduler
              </h2>
            </div>

            <p className="mb-4 text-xs leading-relaxed text-white/40">
              The scheduler is a protected web address. A compatible cron
              service can call it on a timer.
            </p>

            <div className="space-y-2.5 rounded-xl border border-white/[0.07] bg-[#080B13] p-4 text-xs">
              <p>
                <span className="text-white/35">Endpoint:</span>{" "}
                <code className="text-violet/90">POST /api/cron</code>
              </p>
              <p>
                <span className="text-white/35">Header:</span>{" "}
                <code className="text-violet/90">
                  Authorization: Bearer &lt;CRON_SECRET&gt;
                </code>
              </p>
              <p>
                <span className="text-white/35">Local worker:</span>{" "}
                <code className="break-all text-violet/90">
                  npm run worker
                </code>
              </p>
              <p className="text-white/35">
                Set <code className="text-white/55">CRON_SECRET</code> and
                optionally <code className="text-white/55">CRON_URL</code> and{" "}
                <code className="text-white/55">
                  WORKER_INTERVAL_SECONDS
                </code>{" "}
                before starting the local worker.
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={runDueNow}
                disabled={busySign !== null}
                className={btnPrimary}
              >
                {busySign === "scheduler" ? (
                  <Loader2
                    className="h-4 w-4 animate-spin"
                    aria-hidden="true"
                  />
                ) : (
                  <Play className="h-4 w-4" aria-hidden="true" />
                )}
                {busySign === "scheduler"
                  ? "Checking…"
                  : "Run due agents now"}
              </button>

              <span className="text-xs text-white/35">
                Only enabled agents that are due will run.
              </span>
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BrainCircuit
                  className="h-4 w-4 text-violet"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-medium tracking-[-0.02em]">
                  AI account
                </h2>
              </div>

              <Badge tone={flags.ai ? "green" : "amber"}>
                {flags.ai ? "Connected" : "Template mode"}
              </Badge>
            </div>

            {flags.ai ? (
              <p className="flex items-start gap-2 text-sm text-emerald/85">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                AI configuration is detected. Test an AI-powered feature to
                verify that the provider responds successfully. Drafts still
                wait for your approval.
              </p>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-white/50">
                  AI configuration is not detected. The hub uses its built-in
                  templates until all required AI settings are available.
                  Nothing pretends to be AI-generated.
                </p>

                <p className="mt-3 text-xs font-medium text-white/70">
                  Required Cloudflare Production variables:
                </p>

                <div className="mt-2 rounded-xl border border-white/[0.07] bg-[#080B13] p-3.5">
                  <EnvRow name="AI_API_KEY" value="Secret API key" />
                  <EnvRow
                    name="AI_BASE_URL"
                    value="OpenAI-compatible API base URL"
                  />
                  <EnvRow
                    name="AI_MODEL"
                    value="Supported model ID"
                  />
                </div>

                <p className="mt-3 text-[11px] leading-relaxed text-white/35">
                  Keep your API key private. Configure these variables in the
                  Cloudflare Worker Production environment, not in a public
                  repository.
                </p>
              </>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Mail className="h-4 w-4 text-sky" aria-hidden="true" />
                <h2 className="font-display text-lg font-medium tracking-[-0.02em]">
                  Email sending
                </h2>
              </div>

              <Badge tone={flags.email ? "green" : "neutral"}>
                {flags.email ? "Connected" : "Off"}
              </Badge>
            </div>

            {flags.email ? (
              <p className="flex items-start gap-2 text-sm text-emerald/85">
                <CheckCircle2
                  className="mt-0.5 h-4 w-4 shrink-0"
                  aria-hidden="true"
                />
                Resend is connected. Approved email drafts show a Send email
                button. Test it with your own address first.
              </p>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-white/50">
                  Email sending is off. Approved drafts can still open in your
                  email app or be copied. Nothing is sent from the hub.
                </p>

                <div className="mt-3 rounded-xl border border-white/[0.07] bg-[#080B13] p-3.5">
                  <EnvRow
                    name="RESEND_API_KEY"
                    value="Your Resend API key"
                  />
                  <EnvRow
                    name="EMAIL_FROM"
                    value="Verified sender address"
                  />
                </div>

                <p className="mt-3 text-[11px] leading-relaxed text-white/35">
                  Use a sender address on a domain you have verified with
                  Resend. Without a verified domain, sends to other people can
                  fail.
                </p>
              </>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Database
                  className="h-4 w-4 text-emerald"
                  aria-hidden="true"
                />
                <h2 className="font-display text-lg font-medium tracking-[-0.02em]">
                  Data storage
                </h2>
              </div>

              <Badge
                tone={
                  flags.storage.startsWith("Supabase")
                    ? "green"
                    : "amber"
                }
              >
                {flags.storage}
              </Badge>
            </div>

            {flags.storage.startsWith("Supabase") ? (
              <>
                <p className="text-sm leading-relaxed text-white/50">
                  The hub uses Supabase for persistent application data.
                  Data is stored in the{" "}
                  <code className="rounded bg-white/[0.06] px-1 py-0.5 text-xs">
                    pratech_agent_hub_state
                  </code>{" "}
                  table, in the row identified by{" "}
                  <code className="rounded bg-white/[0.06] px-1 py-0.5 text-xs">
                    main
                  </code>
                  .
                </p>

                <div className="mt-3 rounded-xl border border-white/[0.07] bg-[#080B13] p-3.5">
                  <EnvRow
                    name="SUPABASE_URL"
                    value="Project URL configured"
                  />
                  <EnvRow
                    name="SUPABASE_SERVICE_ROLE_KEY"
                    value="Server-side key configured"
                  />
                  <EnvRow
                    name="Database table"
                    value="pratech_agent_hub_state"
                  />
                </div>

                <div className="mt-3 rounded-xl border border-emerald/20 bg-emerald/[0.05] p-3.5 text-xs leading-relaxed text-emerald/85">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <CheckCircle2
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    Supabase configuration detected
                  </span>
                  <p className="mt-1.5">
                    The required Supabase environment variables are detected.
                    This indicates configuration, not a live database
                    connectivity test.
                  </p>
                </div>
              </>
            ) : (
              <>
                <p className="text-sm leading-relaxed text-white/50">
                  Supabase configuration is not detected. The current
                  application storage status is:
                  {" "}
                  <code className="rounded bg-white/[0.06] px-1 py-0.5 text-xs">
                    {flags.storage}
                  </code>
                  .
                </p>

                <div className="mt-3 rounded-xl border border-white/[0.07] bg-[#080B13] p-3.5">
                  <EnvRow
                    name="SUPABASE_URL"
                    value="Your project URL"
                  />
                  <EnvRow
                    name="SUPABASE_SERVICE_ROLE_KEY"
                    value="Service role key (server only)"
                  />
                </div>

                <div className="mt-3 rounded-xl border border-amber/20 bg-amber/[0.05] p-3.5 text-xs leading-relaxed text-amber/85">
                  <span className="inline-flex items-center gap-1.5 font-semibold">
                    <AlertTriangle
                      className="h-3.5 w-3.5"
                      aria-hidden="true"
                    />
                    Supabase configuration required
                  </span>
                  <p className="mt-1.5">
                    Check that both variables are configured in the
                    Cloudflare Worker's Production environment and that the
                    application is reading them correctly.
                  </p>
                </div>
              </>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck
                className="h-4 w-4 text-amber"
                aria-hidden="true"
              />
              <h2 className="font-display text-lg font-medium tracking-[-0.02em]">
                Access and privacy
              </h2>
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-[#080B13] p-3.5">
              <EnvRow
                name="HUB_PASSWORD"
                value="Required in production"
              />
              <EnvRow
                name="HUB_SESSION_SECRET"
                value="Cookie signing secret"
              />
            </div>

            <ul className="mt-3 space-y-1.5 text-xs leading-relaxed text-white/40">
              <li>• Do not share your password or keys.</li>
              <li>• The login cookie lasts 7 days on this browser.</li>
              <li>• This hub is private and blocks search engines in its metadata.</li>
              <li>• The Agents never send messages without an approval step.</li>
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
