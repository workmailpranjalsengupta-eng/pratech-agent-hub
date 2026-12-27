"use client";

import { useCallback, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ExternalLink,
  Globe2,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Plus,
  Radar,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import type { DB, Lead, LeadStatus, Region, RuntimeFlags } from "@/lib/types";
import { CATEGORIES, citiesForCountry, countryNames, regionForCountry } from "@/lib/catalog";
import { callAction, fetchState } from "@/lib/client";
import { formatDate } from "@/lib/format";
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

type AddForm = {
  business: string;
  category: string;
  city: string;
  region: Region;
  country: string;
  website: string;
  email: string;
  phone: string;
  address: string;
};

const EMPTY_ADD: AddForm = {
  business: "",
  category: "",
  city: "",
  region: "india",
  country: "India",
  website: "",
  email: "",
  phone: "",
  address: "",
};

const STATUS_LABEL: Record<LeadStatus, string> = {
  new: "New",
  contacted: "Contacted",
  replied: "Replied",
  won: "Won",
  lost: "Lost",
};

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

const OTHER_CITY = "__other__";

export default function LeadsClient({
  initialDb,
  flags,
}: {
  initialDb: DB;
  flags: RuntimeFlags;
}) {
  const [db, setDb] = useState<DB>(initialDb);
  const [search, setSearch] = useState({
    country: initialDb.settings.lastSearch?.country || "India",
    cityChoice: initialDb.settings.lastSearch?.city || "Mumbai",
    customCity: "",
    category: initialDb.settings.lastSearch?.category || "restaurant",
    limit: initialDb.settings.lastSearch?.limit || 5,
  });
  const [busySearch, setBusySearch] = useState(false);
  const [progress, setProgress] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [lastDraft, setLastDraft] = useState<{ id: string; business: string } | null>(null);
  const [filter, setFilter] = useState<"all" | Region>("all");
  const [query, setQuery] = useState("");
  const [manualOpen, setManualOpen] = useState(false);
  const [addForm, setAddForm] = useState<AddForm>(EMPTY_ADD);
  const [busySign, setBusySign] = useState<string | null>(null);
  const [stats, setStats] = useState<{
    discovered: number;
    duplicatesSkipped: number;
    withWebsite: number;
    withEmail: number;
    withPhone: number;
    enriched: number;
    partial: boolean;
  } | null>(null);
  const [enriching, setEnriching] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    try {
      const next = await fetchState();
      setDb(next.db);
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not refresh leads." });
    }
  }, []);

  const countryList = useMemo(() => countryNames(), []);
  const cityList = useMemo(() => citiesForCountry(search.country), [search.country]);
  const useCustomCity = search.cityChoice === OTHER_CITY;
  const activeCity = useCustomCity ? search.customCity.trim() : search.cityChoice;

  const visibleLeads = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.leads.filter((lead) => {
      if (filter !== "all" && lead.region !== filter) return false;
      if (!q) return true;
      return `${lead.business} ${lead.category} ${lead.city} ${lead.country || ""} ${lead.email || ""}`.toLowerCase().includes(q);
    });
  }, [db.leads, filter, query]);

  const counts = useMemo(
    () => ({
      all: db.leads.length,
      india: db.leads.filter((lead) => lead.region === "india").length,
      international: db.leads.filter((lead) => lead.region === "international").length,
    }),
    [db.leads],
  );

  async function runSearch(event: React.FormEvent) {
    event.preventDefault();
    if (busySearch) return;
    if (!activeCity) {
      setToast({ tone: "error", text: "Enter a city name." });
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusySearch(true);
    setProgress("Searching public map data…");
    setToast(null);
    setLastDraft(null);
    setStats(null);
    try {
      const res = await callAction<{ message?: string; added?: number; stats?: typeof stats }>(
        {
          type: "leads.research",
          criteria: {
            country: search.country,
            city: activeCity,
            category: search.category,
            region: regionForCountry(search.country),
            limit: search.limit,
          },
        },
        controller.signal,
      );
      await refresh();
      if (res.stats) setStats(res.stats);
      setToast({ tone: "ok", text: res.message || "Lead search finished." });

      // Background email enrichment, without blocking the first result.
      const leadsToEnrich = db.leads.filter((lead) => lead.website && !lead.email).map((lead) => lead.id);
      if (leadsToEnrich.length > 0) {
        setEnriching(true);
        setProgress("Looking up public emails…");
        try {
          await callAction({ type: "leads.enrich", leadIds: leadsToEnrich }, controller.signal);
          await refresh();
        } catch {
          // Enrichment is optional; ignore failures.
        } finally {
          setEnriching(false);
        }
      }
    } catch (error) {
      if (controller.signal.aborted) {
        setToast({ tone: "info", text: "Search cancelled." });
      } else {
        setToast({ tone: "error", text: error instanceof Error ? error.message : "Lead search failed." });
      }
    } finally {
      setBusySearch(false);
      setProgress(null);
      abortRef.current = null;
    }
  }

  function cancelSearch() {
    abortRef.current?.abort();
  }

  async function addLead(event: React.FormEvent) {
    event.preventDefault();
    if (busySign) return;
    setBusySign("add");
    setToast(null);
    try {
      const res = await callAction<{ message?: string }>({ type: "leads.add", lead: addForm });
      await refresh();
      setAddForm(EMPTY_ADD);
      setManualOpen(false);
      setToast({ tone: "ok", text: res.message || "Lead added." });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not add lead." });
    } finally {
      setBusySign(null);
    }
  }

  async function updateStatus(lead: Lead, status: LeadStatus) {
    setBusySign(lead.id);
    setToast(null);
    try {
      await callAction({ type: "leads.update", id: lead.id, patch: { status } });
      await refresh();
      setToast({ tone: "ok", text: `${lead.business} marked as ${STATUS_LABEL[status].toLowerCase()}.` });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not update lead." });
    } finally {
      setBusySign(null);
    }
  }

  async function removeLead(lead: Lead) {
    if (!window.confirm(`Delete ${lead.business}? This cannot be undone.`)) return;
    setBusySign(lead.id);
    setToast(null);
    try {
      await callAction({ type: "leads.delete", id: lead.id });
      await refresh();
      setToast({ tone: "ok", text: `${lead.business} deleted.` });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not delete lead." });
    } finally {
      setBusySign(null);
    }
  }

  async function quickDraft(lead: Lead) {
    setBusySign(lead.id);
    setToast(null);
    setLastDraft(null);
    try {
      const channel = lead.email ? "email" : lead.phone ? "whatsapp" : "email";
      const res = await callAction<{ message?: string; approvalId?: string }>({
        type: "marketing.outreach",
        leadId: lead.id,
        channel,
        kind: "outreach",
      });
      await refresh();
      setLastDraft({ id: res.approvalId || "", business: lead.business });
      setToast({ tone: "ok", text: res.message || "Draft added to Approvals." });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not create draft." });
    } finally {
      setBusySign(null);
    }
  }

  return (
    <div>
      <PageHeading
        kicker="Lead Finder agent"
        title="Find new clients"
        subtitle="Search public business listings in supported countries. New leads appear here with public contact details."
        right={
          <>
            <Badge tone="blue">{counts.india} India</Badge>
            <Badge tone="violet">{counts.international} international</Badge>
          </>
        }
      />

      {toast ? (
        <div className="mb-5 space-y-2">
          <Notice tone={toast.tone === "ok" ? "green" : toast.tone === "error" ? "red" : "blue"} className="flex items-start justify-between gap-3">
            <span>{toast.text}</span>
            <div className="flex shrink-0 items-center gap-3">
              {lastDraft ? (
                <Link href="/approvals" className="text-xs font-semibold underline underline-offset-2">
                  Open Approvals
                </Link>
              ) : null}
              <button type="button" onClick={() => setToast(null)} className="text-xs opacity-60 hover:opacity-100">
                Dismiss
              </button>
            </div>
          </Notice>
        </div>
      ) : null}

      <Card className="mb-5 p-5">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Search public business listings</h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-white/40">
              Uses public OpenStreetMap map data. It is free. Results depend on public listings. Only businesses with a
              public website, phone or email are added.
            </p>
          </div>
          <button type="button" onClick={() => setManualOpen((value) => !value)} className={btnGhost}>
            {manualOpen ? <X className="h-4 w-4" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
            {manualOpen ? "Close manual form" : "Add lead manually"}
          </button>
        </div>

        <form onSubmit={runSearch} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[1.1fr_1fr_1.4fr_0.6fr_auto] lg:items-end">
          <div>
            <label htmlFor="lead-country" className={labelClass}>Country</label>
            <select
              id="lead-country"
              value={search.country}
              onChange={(event) => {
                const country = event.target.value;
                const firstCity = citiesForCountry(country)[0] || "";
                setSearch((prev) => ({ ...prev, country, cityChoice: firstCity || OTHER_CITY, customCity: "" }));
              }}
              className={inputClass}
            >
              {countryList.map((country) => (
                <option key={country} value={country}>{country}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lead-city" className={labelClass}>City</label>
            <select
              id="lead-city"
              value={search.cityChoice}
              onChange={(event) => setSearch((prev) => ({ ...prev, cityChoice: event.target.value }))}
              className={inputClass}
            >
              {cityList.map((city) => (
                <option key={city} value={city}>{city}</option>
              ))}
              <option value={OTHER_CITY}>Other city…</option>
            </select>
            {useCustomCity ? (
              <input
                value={search.customCity}
                onChange={(event) => setSearch((prev) => ({ ...prev, customCity: event.target.value }))}
                className={`${inputClass} mt-2`}
                placeholder="Type any city name"
                aria-label="Custom city"
              />
            ) : null}
          </div>
          <div>
            <label htmlFor="lead-category" className={labelClass}>Business type</label>
            <select
              id="lead-category"
              value={search.category}
              onChange={(event) => setSearch((prev) => ({ ...prev, category: event.target.value }))}
              className={inputClass}
            >
              {CATEGORIES.map((category) => (
                <option key={category.id} value={category.id}>{category.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="lead-limit" className={labelClass}>How many</label>
            <select
              id="lead-limit"
              value={search.limit}
              onChange={(event) => setSearch((prev) => ({ ...prev, limit: Number(event.target.value) }))}
              className={inputClass}
            >
              {[3, 5, 8, 10, 15, 25].map((value) => (
                <option key={value} value={value}>{value}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-2">
            <button type="submit" disabled={busySearch} className={`${btnPrimary} w-full lg:w-auto`}>
              {busySearch ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Search className="h-4 w-4" aria-hidden="true" />}
              {busySearch ? "Searching…" : "Find leads"}
            </button>
            {busySearch ? (
              <button type="button" onClick={cancelSearch} className={`${btnGhost} !px-3`} aria-label="Cancel search">
                <Square className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </form>

        {busySearch && progress ? (
          <div className="mt-4 flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] px-4 py-3 text-xs text-white/55">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
            <span>{progress}</span>
          </div>
        ) : null}

        {stats ? (
          <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs">
              <div className="text-white/40">Discovered</div>
              <div className="mt-0.5 font-semibold text-white">{stats.discovered}</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs">
              <div className="text-white/40">Duplicates skipped</div>
              <div className="mt-0.5 font-semibold text-white">{stats.duplicatesSkipped}</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs">
              <div className="text-white/40">With website</div>
              <div className="mt-0.5 font-semibold text-white">{stats.withWebsite}</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs">
              <div className="text-white/40">With email</div>
              <div className="mt-0.5 font-semibold text-white">{stats.withEmail + (stats.enriched || 0)}</div>
            </div>
            <div className="rounded-xl border border-white/[0.08] bg-white/[0.02] px-3 py-2 text-xs">
              <div className="text-white/40">With phone</div>
              <div className="mt-0.5 font-semibold text-white">{stats.withPhone}</div>
            </div>
          </div>
        ) : null}

        {stats?.partial ? (
          <p className="mt-3 text-[11px] text-amber/80">
            The map service was partly unavailable. Showing the results found so far.
          </p>
        ) : null}

        {!flags.ai ? (
          <p className="mt-3 flex items-center gap-1.5 text-[11px] text-white/30">
            <Sparkles className="h-3 w-3" aria-hidden="true" />
            Lead search works without AI. Outreach drafts will use templates until you connect an AI account.
          </p>
        ) : null}

        {manualOpen ? (
          <form onSubmit={addLead} className="mt-5 grid gap-3 rounded-2xl border border-white/[0.08] bg-white/[0.02] p-4 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label htmlFor="add-business" className={labelClass}>Business name *</label>
              <input id="add-business" required value={addForm.business} onChange={(e) => setAddForm({ ...addForm, business: e.target.value })} className={inputClass} placeholder="e.g. Blue Door Café" />
            </div>
            <div>
              <label htmlFor="add-category" className={labelClass}>Business type *</label>
              <input id="add-category" required list="lead-category-list" value={addForm.category} onChange={(e) => setAddForm({ ...addForm, category: e.target.value })} className={inputClass} placeholder="e.g. Cafés" />
              <datalist id="lead-category-list">
                {CATEGORIES.map((category) => (
                  <option key={category.id} value={category.label} />
                ))}
              </datalist>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="add-city" className={labelClass}>City *</label>
                <input id="add-city" required value={addForm.city} onChange={(e) => setAddForm({ ...addForm, city: e.target.value })} className={inputClass} placeholder="City" />
              </div>
              <div>
                <label htmlFor="add-country" className={labelClass}>Country</label>
                <select id="add-country" value={addForm.country} onChange={(e) => setAddForm({ ...addForm, country: e.target.value, region: regionForCountry(e.target.value) })} className={inputClass}>
                  {countryList.map((country) => (
                    <option key={country} value={country}>{country}</option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="add-email" className={labelClass}>Email</label>
              <input id="add-email" type="email" value={addForm.email} onChange={(e) => setAddForm({ ...addForm, email: e.target.value })} className={inputClass} placeholder="name@business.com" />
            </div>
            <div>
              <label htmlFor="add-phone" className={labelClass}>Phone / WhatsApp</label>
              <input id="add-phone" value={addForm.phone} onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })} className={inputClass} placeholder="+91..." />
            </div>
            <div>
              <label htmlFor="add-website" className={labelClass}>Website</label>
              <input id="add-website" value={addForm.website} onChange={(e) => setAddForm({ ...addForm, website: e.target.value })} className={inputClass} placeholder="business.com" />
            </div>
            <div className="sm:col-span-2 lg:col-span-2">
              <label htmlFor="add-address" className={labelClass}>Address (optional)</label>
              <input id="add-address" value={addForm.address} onChange={(e) => setAddForm({ ...addForm, address: e.target.value })} className={inputClass} placeholder="Street, area" />
            </div>
            <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
              <button type="submit" disabled={busySign === "add"} className={`${btnPrimary} w-full`}>
                {busySign === "add" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                Save lead
              </button>
            </div>
          </form>
        ) : null}
      </Card>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {([
            ["all", `All (${counts.all})`],
            ["india", `India (${counts.india})`],
            ["international", `International (${counts.international})`],
          ] as const).map(([value, label]) => (
            <button
              key={value}
              type="button"
              onClick={() => setFilter(value)}
              className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                filter === value
                  ? "border-violet/40 bg-violet/15 text-white"
                  : "border-white/10 bg-white/[0.02] text-white/45 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/25" aria-hidden="true" />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Filter leads…"
            className={`${inputClass} pl-9`}
          />
        </div>
      </div>

      {visibleLeads.length === 0 ? (
        <EmptyState
          icon={<Radar className="h-7 w-7" aria-hidden="true" />}
          title={db.leads.length === 0 ? "No leads yet" : "No leads match this filter"}
          text={
            db.leads.length === 0
              ? "Choose a country, city and business type above, then press Find leads. You can also add a lead manually. If no results appear, try another category or city."
              : "Try another region, country or clear the filter."
          }
        />
      ) : (
        <div className="grid gap-3 xl:grid-cols-2">
          {visibleLeads.map((lead) => {
            const isBusy = busySign === lead.id;
            return (
              <Card key={lead.id} className="p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h3 className="font-display text-lg font-medium tracking-[-0.02em] text-white">{lead.business}</h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-2 text-xs text-white/45">
                      <Badge tone={lead.region === "india" ? "blue" : "violet"}>
                        {lead.region === "india" ? "India" : "International"}
                      </Badge>
                      <span>{lead.category}</span>
                      <span className="text-white/20">·</span>
                      <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" aria-hidden="true" />{lead.city}{lead.country ? `, ${lead.country}` : ""}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label={`Status for ${lead.business}`}
                      value={lead.status}
                      onChange={(event) => updateStatus(lead, event.target.value as LeadStatus)}
                      disabled={isBusy}
                      className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-white/70 outline-none focus:border-electric/60"
                    >
                      {(Object.keys(STATUS_LABEL) as LeadStatus[]).map((status) => (
                        <option key={status} value={status}>{STATUS_LABEL[status]}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-4 space-y-1.5 text-sm">
                  {lead.email ? (
                    <a href={`mailto:${lead.email}`} className="flex items-start gap-2 break-all text-white/60 transition hover:text-white">
                      <Mail className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" aria-hidden="true" />
                      {lead.email}
                      <span className="ml-1 text-[10px] uppercase tracking-wide text-white/30">{lead.emailSource === "website" ? "found on site" : "public listing"}</span>
                    </a>
                  ) : null}
                  {lead.phone ? (
                    <a href={`tel:${lead.phone.replace(/[^\\d+]/g, "")}`} className="flex items-start gap-2 text-white/60 transition hover:text-white">
                      <Phone className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" aria-hidden="true" />
                      {lead.phone}
                    </a>
                  ) : null}
                  {lead.website ? (
                    <a href={lead.website} target="_blank" rel="noopener noreferrer" className="flex items-start gap-2 text-white/60 transition hover:text-white">
                      <Globe2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/30" aria-hidden="true" />
                      <span className="truncate">{hostOf(lead.website)}</span>
                      <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-white/25" aria-hidden="true" />
                    </a>
                  ) : null}
                  {lead.address ? (
                    <p className="flex items-start gap-2 text-white/40">
                      <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-white/25" aria-hidden="true" />
                      {lead.address}
                    </p>
                  ) : null}
                  {!lead.email && !lead.phone && !lead.website ? (
                    <p className="text-xs text-amber/80">No public contact detail saved. Add one before outreach.</p>
                  ) : null}
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-white/[0.06] pt-3.5">
                  <div className="flex items-center gap-3 text-[11px] text-white/30">
                    <span>Added {formatDate(lead.createdAt)}</span>
                    {lead.sourceUrl ? (
                      <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline decoration-white/15 underline-offset-2 transition hover:text-white/60">
                        Map source <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    ) : (
                      <span>Manual lead</span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button type="button" onClick={() => quickDraft(lead)} disabled={isBusy} className={`${btnPrimary} !px-3.5 !py-2 !text-xs`}>
                      {isBusy ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />}
                      Draft outreach
                    </button>
                    <Link href="/marketing" className={`${btnGhost} !px-3.5 !py-2 !text-xs`}>
                      Customise
                    </Link>
                    <button type="button" onClick={() => removeLead(lead)} disabled={isBusy} className={btnDanger} aria-label={`Delete ${lead.business}`}>
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {enriching ? (
        <p className="mt-3 text-[11px] text-white/35">Looking up public emails in the background…</p>
      ) : null}
    </div>
  );
}
