"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { Download, FileCode2, Loader2, PanelsTopLeft, Sparkles, Upload, Wand2 } from "lucide-react";
import type { DB, RuntimeFlags, SiteDraft, SiteStyle, SiteTypeId } from "@/lib/types";
import { CATEGORIES } from "@/lib/catalog";
import { callAction, fetchState } from "@/lib/client";
import { formatDateTime, slugify } from "@/lib/format";
import {
  Badge,
  Card,
  EmptyState,
  Notice,
  PageHeading,
  btnPrimary,
  inputClass,
  labelClass,
} from "@/components/ui";

type Toast = { tone: "ok" | "error" | "info"; text: string };

const STYLES: { id: SiteStyle; name: string; hint: string; swatches: string[] }[] = [
  { id: "midnight", name: "Midnight", hint: "Dark, premium, violet glow", swatches: ["#071018", "#7c6cff", "#35d0ba"] },
  { id: "paper", name: "Paper", hint: "Warm, light, easy to read", swatches: ["#f7f4ee", "#e2572b", "#2d6a4f"] },
  { id: "sunset", name: "Sunset", hint: "Bold, warm, full of colour", swatches: ["#160a1f", "#ff5c8a", "#ffb86b"] },
];

const SITE_TYPES: { id: SiteTypeId; label: string }[] = [
  { id: "auto", label: "Auto-detect from the brief" },
  { id: "business", label: "Business / services website" },
  { id: "restaurant", label: "Restaurant / café website" },
  { id: "ecommerce", label: "Online store / catalogue" },
  { id: "portfolio", label: "Portfolio / work showcase" },
  { id: "booking", label: "Booking / appointments website" },
  { id: "landing", label: "One-page landing page" },
];

const EMPTY_FORM = {
  sourceLeadId: "",
  businessName: "",
  category: "",
  city: "",
  goal: "",
  style: "midnight" as SiteStyle,
  phone: "",
  email: "",
  siteType: "auto" as SiteTypeId,
  brandColor: "",
  requirements: "",
};

const BRIEF_LIMIT = 6000;

export default function SitesClient({ initialDb, flags }: { initialDb: DB; flags: RuntimeFlags }) {
  const [db, setDb] = useState<DB>(initialDb);
  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [selectedId, setSelectedId] = useState(initialDb.sites[0]?.id || "");
  const [busySign, setBusySign] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchState();
      setDb(next.db);
      if (!next.db.sites.some((site) => site.id === selectedId)) {
        setSelectedId(next.db.sites[0]?.id || "");
      }
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not refresh data." });
    }
  }, [selectedId]);

  const selectedSite = useMemo(() => db.sites.find((site) => site.id === selectedId), [db.sites, selectedId]);

  function pickLead(leadId: string) {
    if (!leadId) {
      setForm((prev) => ({ ...prev, sourceLeadId: "" }));
      return;
    }
    const lead = db.leads.find((item) => item.id === leadId);
    if (!lead) return;
    setForm((prev) => ({
      ...prev,
      sourceLeadId: lead.id,
      businessName: lead.business,
      category: lead.category,
      city: lead.city,
      phone: lead.phone || "",
      email: lead.email || "",
    }));
  }

  async function handleBriefFile(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    const file = input.files?.[0];
    if (!file) return;
    if (file.size > 60_000) {
      setToast({ tone: "error", text: "That file is too large. Use a .txt or .md brief under 60 KB." });
      input.value = "";
      return;
    }
    try {
      const text = (await file.text()).replace(/\r\n/g, "\n").trim();
      if (!text) {
        setToast({ tone: "error", text: "That file is empty. Add your requirements and try again." });
        return;
      }
      const wasCut = text.length > BRIEF_LIMIT;
      setForm((prev) => {
        const existing = prev.requirements.trim();
        const combined = existing ? `${existing}\n\n${text}` : text;
        return { ...prev, requirements: combined.slice(0, BRIEF_LIMIT) };
      });
      setToast({
        tone: wasCut ? "info" : "ok",
        text: wasCut ? "Brief loaded. It was longer than 6,000 characters, so only the first part was kept." : `Brief loaded from ${file.name}.`,
      });
    } catch {
      setToast({ tone: "error", text: "Could not read that file. Please paste the brief into the box instead." });
    } finally {
      input.value = "";
    }
  }

  async function generate(event: React.FormEvent) {
    event.preventDefault();
    if (busySign) return;
    setBusySign("generate");
    setToast(null);
    try {
      const res = await callAction<{ site?: SiteDraft; message?: string }>({
        type: "sites.generate",
        input: {
          businessName: form.businessName,
          category: form.category,
          city: form.city,
          goal: form.goal,
          style: form.style,
          phone: form.phone,
          email: form.email,
          siteType: form.siteType,
          brandColor: form.brandColor || undefined,
          requirements: form.requirements || undefined,
        },
        sourceLeadId: form.sourceLeadId || undefined,
      });
      await refresh();
      if (res.site) setSelectedId(res.site.id);
      setToast({ tone: "ok", text: res.message || "Website draft ready." });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not build the site draft." });
    } finally {
      setBusySign(null);
    }
  }

  function download(site: SiteDraft) {
    const blob = new Blob([site.html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${slugify(site.businessName)}-concept.html`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast({ tone: "ok", text: `Downloaded ${slugify(site.businessName)}-concept.html` });
  }

  const hasBrief = form.requirements.trim().length > 0;

  return (
    <div>
      <PageHeading
        kicker="Site Builder agent"
        title="Website drafts"
        subtitle="Turn a lead or a client brief into a multi-page website draft. Write what you want, pick a website type, preview it, and download one HTML file with working page navigation."
        right={
          <>
            <Badge tone="green">{db.sites.length} drafts</Badge>
            <Badge tone="amber">{flags.ai ? "AI brief analysis on" : "Rule-based brief analysis"}</Badge>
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

      <div className="grid gap-5 xl:grid-cols-[0.9fr_1.1fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Wand2 className="h-4 w-4 text-emerald" aria-hidden="true" />
            <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Build a new site draft</h2>
          </div>

          <form onSubmit={generate} className="space-y-4">
            <div>
              <label htmlFor="site-lead" className={labelClass}>Start from a lead (optional)</label>
              <select id="site-lead" value={form.sourceLeadId} onChange={(event) => pickLead(event.target.value)} className={inputClass}>
                <option value="">Type the details myself</option>
                {db.leads.map((lead) => (
                  <option key={lead.id} value={lead.id}>
                    {lead.business} · {lead.city}
                  </option>
                ))}
              </select>
              {db.leads.length === 0 ? (
                <p className="mt-1.5 text-[11px] text-white/30">
                  No leads yet. You can still fill the fields below, or{" "}
                  <Link href="/leads" className="underline decoration-white/20 underline-offset-2 hover:text-white/60">find leads</Link>.
                </p>
              ) : null}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="site-business" className={labelClass}>Business name *</label>
                <input id="site-business" required value={form.businessName} onChange={(e) => setForm({ ...form, businessName: e.target.value })} className={inputClass} placeholder="e.g. Blue Door Café" />
              </div>
              <div>
                <label htmlFor="site-category" className={labelClass}>Business type *</label>
                <input id="site-category" required list="site-category-list" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} className={inputClass} placeholder="e.g. Cafés" />
                <datalist id="site-category-list">
                  {CATEGORIES.map((category) => (
                    <option key={category.id} value={category.label} />
                  ))}
                  <option value="Business" />
                </datalist>
              </div>
              <div>
                <label htmlFor="site-city" className={labelClass}>City *</label>
                <input id="site-city" required value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })} className={inputClass} placeholder="City" />
              </div>
              <div>
                <label htmlFor="site-goal" className={labelClass}>Main goal</label>
                <input id="site-goal" value={form.goal} onChange={(e) => setForm({ ...form, goal: e.target.value })} className={inputClass} placeholder="e.g. get more table bookings" />
              </div>
              <div>
                <label htmlFor="site-phone" className={labelClass}>Phone / WhatsApp</label>
                <input id="site-phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className={inputClass} placeholder="+91..." />
              </div>
              <div>
                <label htmlFor="site-email" className={labelClass}>Email</label>
                <input id="site-email" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputClass} placeholder="name@business.com" />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-[1fr_auto]">
              <div>
                <label htmlFor="site-type" className={labelClass}>Website type</label>
                <select id="site-type" value={form.siteType} onChange={(e) => setForm({ ...form, siteType: e.target.value as SiteTypeId })} className={inputClass}>
                  {SITE_TYPES.map((type) => (
                    <option key={type.id} value={type.id}>{type.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="site-colour" className={labelClass}>Brand colour</label>
                <div className="flex items-center gap-2">
                  <input
                    id="site-colour"
                    type="color"
                    aria-label="Brand colour"
                    value={form.brandColor || "#7c6cff"}
                    onChange={(e) => setForm({ ...form, brandColor: e.target.value })}
                    className="h-[42px] w-12 cursor-pointer rounded-xl border border-white/10 bg-white/[0.03] p-1"
                  />
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, brandColor: "" })}
                    disabled={!form.brandColor}
                    className="rounded-xl border border-white/10 px-3 py-2.5 text-xs text-white/55 transition hover:border-white/25 hover:text-white disabled:cursor-default disabled:opacity-40"
                  >
                    {form.brandColor ? "Clear" : "Style default"}
                  </button>
                </div>
              </div>
            </div>

            <div>
              <div className="flex items-end justify-between gap-3">
                <label htmlFor="site-requirements" className={labelClass}>Written brief / requirements</label>
                <label
                  htmlFor="site-brief-file"
                  className="mb-1.5 inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-[11px] font-medium text-white/60 transition hover:border-white/25 hover:text-white"
                >
                  <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                  Upload .txt or .md
                  <input
                    id="site-brief-file"
                    type="file"
                    accept=".txt,.md,text/plain,text/markdown"
                    className="sr-only"
                    onChange={(event) => void handleBriefFile(event)}
                  />
                </label>
              </div>
              <textarea
                id="site-requirements"
                rows={7}
                maxLength={BRIEF_LIMIT}
                value={form.requirements}
                onChange={(e) => setForm({ ...form, requirements: e.target.value })}
                className={`${inputClass} resize-y leading-relaxed`}
                placeholder={"Describe the website you want. For example:\nI need a website for my café in Mumbai with a menu page, gallery, table booking, WhatsApp button, pricing and FAQ. Keep it warm and simple. Do not invent reviews."}
              />
              <p className="mt-1.5 text-[11px] leading-relaxed text-white/35">
                {form.requirements.length}/{BRIEF_LIMIT} characters. Mention the pages, sections and features you want. With AI on, AI plans
                the pages and writes the copy from this brief. With AI off, built-in rules detect the requested pages and sections. Leave it
                empty to use only the website type and business details.
              </p>
            </div>

            <div>
              <span className={labelClass}>Style</span>
              <div className="grid gap-2 sm:grid-cols-3">
                {STYLES.map((style) => {
                  const active = form.style === style.id;
                  return (
                    <button
                      key={style.id}
                      type="button"
                      onClick={() => setForm({ ...form, style: style.id })}
                      className={`rounded-xl border p-3 text-left transition ${
                        active ? "border-emerald/50 bg-emerald/[0.08]" : "border-white/10 bg-white/[0.02] hover:border-white/20"
                      }`}
                    >
                      <span className="flex -space-x-1.5">
                        {style.swatches.map((color) => (
                          <span key={color} className="h-4 w-4 rounded-full border border-white/20" style={{ backgroundColor: color }} />
                        ))}
                      </span>
                      <span className="mt-2 block text-sm font-medium text-white/90">{style.name}</span>
                      <span className="mt-0.5 block text-[11px] leading-snug text-white/35">{style.hint}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <button type="submit" disabled={busySign === "generate"} className={`${btnPrimary} w-full`}>
              {busySign === "generate" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Sparkles className="h-4 w-4" aria-hidden="true" />}
              {busySign === "generate" ? (hasBrief ? "Reading brief and building…" : "Building site draft…") : hasBrief ? "Read brief and build draft" : "Build site draft"}
            </button>
          </form>

          <div className="mt-5 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-[11px] leading-relaxed text-white/35">
            <span className="font-semibold text-white/55">{flags.ai ? "AI brief analysis is on." : "Built-in brief analysis (AI is off)."}</span>{" "}
            {flags.ai
              ? "AI plans the pages and writes the copy from your brief, then falls back to the template if the reply is not valid."
              : "Rules read the brief and build the requested pages and sections. Connect an AI account in Settings for custom AI-written copy."}{" "}
            The draft is one HTML file with a working multi-page menu, mobile layout, basic SEO tags and clear placeholders. Reviews, prices and
            personal facts are never invented. It is still a concept draft, not a full custom web app or online checkout.
          </div>
        </Card>

        <div className="min-w-0 space-y-5">
          <Card className="p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <PanelsTopLeft className="h-4 w-4 text-emerald" aria-hidden="true" />
                <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Preview</h2>
              </div>
              {db.sites.length > 0 ? (
                <select
                  aria-label="Choose site draft"
                  value={selectedId}
                  onChange={(event) => setSelectedId(event.target.value)}
                  className="max-w-full rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-white/70 outline-none focus:border-electric/60 sm:max-w-[260px]"
                >
                  {db.sites.map((site) => (
                    <option key={site.id} value={site.id}>
                      {site.businessName} · {site.style}
                    </option>
                  ))}
                </select>
              ) : null}
            </div>

            {selectedSite ? (
              <>
                <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0B0E17]">
                  <iframe
                    title={`Website preview for ${selectedSite.businessName}`}
                    srcDoc={selectedSite.html}
                    sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox"
                    className="h-[560px] w-full bg-white"
                  />
                </div>
                <p className="mt-2 text-[11px] text-white/35">Use the website&apos;s own top menu inside the preview to move between pages.</p>

                <div className="mt-4 flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-white/90">{selectedSite.businessName}</p>
                    <p className="mt-0.5 text-xs text-white/40">
                      {selectedSite.category} · {selectedSite.city} · {formatDateTime(selectedSite.createdAt)}
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <Badge tone="amber">{selectedSite.mode === "template" ? "Template brief draft" : "AI brief draft"}</Badge>
                      {selectedSite.siteType ? <Badge tone="neutral">{selectedSite.siteType}</Badge> : null}
                      <Badge tone="neutral">{selectedSite.style}</Badge>
                      {selectedSite.plan ? (
                        <Badge tone="green">{selectedSite.plan.pages.length} page{selectedSite.plan.pages.length === 1 ? "" : "s"}</Badge>
                      ) : null}
                      {selectedSite.brandColor ? (
                        <span className="inline-flex items-center gap-1.5 rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-white/55">
                          <span className="h-2.5 w-2.5 rounded-full border border-white/20" style={{ backgroundColor: selectedSite.brandColor }} />
                          {selectedSite.brandColor}
                        </span>
                      ) : null}
                      {selectedSite.goal ? <Badge tone="neutral">Goal: {selectedSite.goal.slice(0, 40)}</Badge> : null}
                    </div>
                  </div>
                  <button type="button" onClick={() => download(selectedSite)} className={btnPrimary}>
                    <Download className="h-4 w-4" aria-hidden="true" />
                    Download HTML
                  </button>
                </div>

                {selectedSite.plan ? (
                  <div className="mt-4 space-y-3 rounded-xl border border-white/[0.07] bg-white/[0.02] p-4">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/35">Pages</span>
                      {selectedSite.plan.pages.map((page) => (
                        <span key={page.slug} className="rounded-full border border-white/10 bg-white/[0.03] px-2.5 py-1 text-[11px] text-white/70">
                          {page.name}
                        </span>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="mr-1 text-[11px] font-semibold uppercase tracking-[0.16em] text-white/35">Features</span>
                      {selectedSite.plan.features.map((feature) => (
                        <span key={feature} className="rounded-full border border-emerald/20 bg-emerald/[0.06] px-2.5 py-1 text-[11px] text-emerald-100/80">
                          {feature}
                        </span>
                      ))}
                    </div>
                    {selectedSite.plan.notes.length > 0 ? (
                      <ul className="space-y-1.5 border-t border-white/[0.06] pt-3 text-[11px] leading-relaxed text-white/45">
                        {selectedSite.plan.notes.map((note) => (
                          <li key={note} className="flex gap-2">
                            <span className="mt-[7px] h-1 w-1 shrink-0 rounded-full bg-white/30" aria-hidden="true" />
                            <span>{note}</span>
                          </li>
                        ))}
                      </ul>
                    ) : null}
                    {selectedSite.requirements ? (
                      <details className="border-t border-white/[0.06] pt-3">
                        <summary className="cursor-pointer text-[11px] font-semibold uppercase tracking-[0.16em] text-white/35 hover:text-white/60">
                          View brief used
                        </summary>
                        <p className="mt-2 whitespace-pre-wrap break-words text-[11px] leading-relaxed text-white/45">{selectedSite.requirements}</p>
                      </details>
                    ) : null}
                  </div>
                ) : (
                  <p className="mt-4 rounded-xl border border-white/[0.07] bg-white/[0.02] p-3.5 text-[11px] leading-relaxed text-white/35">
                    This older draft has no saved page plan. Build a new draft from a brief to get pages, features and notes here.
                  </p>
                )}
              </>
            ) : (
              <EmptyState
                icon={<FileCode2 className="h-7 w-7" aria-hidden="true" />}
                title="No site drafts yet"
                text="Fill the form on the left, add your requirements, and press Build site draft. The preview will appear here."
              />
            )}
          </Card>

          {db.sites.length > 1 ? (
            <Card className="p-5">
              <h2 className="mb-3 font-display text-lg font-medium tracking-[-0.02em]">All site drafts</h2>
              <ul className="space-y-2">
                {db.sites.map((site) => (
                  <li key={site.id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(site.id)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left text-sm transition ${
                        site.id === selectedId
                          ? "border-emerald/35 bg-emerald/[0.07] text-white"
                          : "border-white/[0.06] bg-white/[0.02] text-white/60 hover:border-white/15 hover:text-white"
                      }`}
                    >
                      <span className="truncate">{site.businessName}</span>
                      <span className="shrink-0 text-[11px] text-white/30">
                        {site.plan ? `${site.plan.pages.length} page${site.plan.pages.length === 1 ? "" : "s"} · ` : ""}
                        {site.city}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
