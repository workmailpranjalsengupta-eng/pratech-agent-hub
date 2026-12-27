import { CATEGORIES, COUNTRIES, dialCodeForCountry, findCategory, findCountry, regionForCountry } from "./catalog";
import type { Lead, LeadResearchResult, LeadResearchStats, LeadSearch, Region } from "./types";
import { nowIso, uid } from "./format";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

const NOMINATIM_URL = "https://nominatim.openstreetmap.org/search";
const USER_AGENT = "PRATECH-AgentHub/1.0 (contact: editornaitik4@gmail.com)";

type OverpassElement = {
  type: string;
  id: number;
  tags?: Record<string, string>;
  center?: { lat: number; lon: number };
  lat?: number;
  lon?: number;
};

type Candidate = Lead & { score: number };

type ResolvedLocation = {
  country: string;
  countryCode: string;
  city: string;
  region: Region;
  lat: number;
  lon: number;
};

type FetchResult = {
  elements: OverpassElement[];
  warning?: string;
  failed: boolean;
};

const geocodeCache = new Map<string, { expires: number; value: ResolvedLocation }>();
const overpassCache = new Map<string, { expires: number; value: OverpassElement[] }>();
const inFlight = new Map<string, Promise<LeadResearchResult>>();

const CACHE_TTL = 10 * 60 * 1000;
const MAX_HTML_BYTES = 250_000;
const ENRICH_CONCURRENCY = 3;

function now(): number {
  return Date.now();
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function jitter(ms: number): number {
  return Math.round(ms * (0.8 + Math.random() * 0.4));
}

function normalizeWebsite(value?: string): string | undefined {
  const raw = (value || "").trim();
  if (!raw) return undefined;
  if (/^https?:\/\//i.test(raw)) return raw;
  if (raw.startsWith("//")) return `https:${raw}`;
  return `https://${raw}`;
}

function normalizeEmail(value?: string): string | undefined {
  const raw = (value || "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw) ? raw : undefined;
}

const COUNTRY_DIAL: Record<string, { code: string; min: number; max: number }> = {
  India: { code: "91", min: 10, max: 10 },
  "United States": { code: "1", min: 10, max: 10 },
  "United Kingdom": { code: "44", min: 9, max: 10 },
  Canada: { code: "1", min: 10, max: 10 },
  Australia: { code: "61", min: 9, max: 9 },
  "United Arab Emirates": { code: "971", min: 8, max: 9 },
  Singapore: { code: "65", min: 8, max: 8 },
  Germany: { code: "49", min: 9, max: 12 },
  France: { code: "33", min: 9, max: 9 },
  Netherlands: { code: "31", min: 9, max: 9 },
  Spain: { code: "34", min: 9, max: 9 },
  Italy: { code: "39", min: 9, max: 10 },
  Japan: { code: "81", min: 9, max: 10 },
  "South Korea": { code: "82", min: 9, max: 10 },
  "New Zealand": { code: "64", min: 8, max: 9 },
  "South Africa": { code: "27", min: 9, max: 9 },
  Brazil: { code: "55", min: 10, max: 11 },
  Mexico: { code: "52", min: 10, max: 10 },
  "Saudi Arabia": { code: "966", min: 9, max: 9 },
  Qatar: { code: "974", min: 8, max: 8 },
  "Hong Kong": { code: "852", min: 8, max: 8 },
  Ireland: { code: "353", min: 9, max: 9 },
  Switzerland: { code: "41", min: 9, max: 9 },
  Sweden: { code: "46", min: 9, max: 9 },
  Norway: { code: "47", min: 8, max: 8 },
  Denmark: { code: "45", min: 8, max: 8 },
  Belgium: { code: "32", min: 9, max: 9 },
  Poland: { code: "48", min: 9, max: 9 },
  Turkey: { code: "90", min: 10, max: 10 },
  Indonesia: { code: "62", min: 9, max: 12 },
  Malaysia: { code: "60", min: 9, max: 10 },
  Thailand: { code: "66", min: 9, max: 9 },
  Philippines: { code: "63", min: 10, max: 10 },
  Vietnam: { code: "84", min: 9, max: 10 },
  Bangladesh: { code: "880", min: 10, max: 10 },
  "Sri Lanka": { code: "94", min: 9, max: 9 },
  Nepal: { code: "977", min: 10, max: 10 },
  Pakistan: { code: "92", min: 10, max: 10 },
  Kenya: { code: "254", min: 9, max: 9 },
  Nigeria: { code: "234", min: 10, max: 10 },
  Egypt: { code: "20", min: 9, max: 10 },
  Israel: { code: "972", min: 9, max: 9 },
  Chile: { code: "56", min: 9, max: 9 },
  Argentina: { code: "54", min: 10, max: 10 },
  Colombia: { code: "57", min: 10, max: 10 },
  Peru: { code: "51", min: 9, max: 9 },
  Morocco: { code: "212", min: 9, max: 9 },
  Ghana: { code: "233", min: 9, max: 9 },
};

function normalizePhone(value: string | undefined, countryHint?: string): string | undefined {
  const raw = (value || "").trim();
  if (!raw) return undefined;
  const first = (raw.split(/[;,]/)[0] || raw).trim();
  const digits = first.replace(/\D/g, "");
  if (digits.length < 7 || digits.length > 15) return undefined;

  const dial = countryHint ? COUNTRY_DIAL[countryHint] : undefined;
  if (!dial) return `+${digits}`;

  let national = "";
  if (first.startsWith("+")) {
    if (digits.startsWith(dial.code) && digits.length > dial.code.length) {
      national = digits.slice(dial.code.length);
    } else {
      national = digits;
    }
  } else if (digits.startsWith(dial.code) && digits.length >= dial.code.length + dial.min - 1) {
    national = digits.slice(dial.code.length);
  } else {
    national = digits.startsWith("0") ? digits.slice(1) : digits;
  }

  if (national.length < dial.min || national.length > dial.max) return undefined;
  return `+${dial.code} ${national}`;
}

function joinAddress(tags: Record<string, string>): string | undefined {
  const parts = [
    tags["addr:housenumber"],
    tags["addr:street"],
    tags["addr:suburb"],
    tags["addr:city"],
    tags["addr:state"],
    tags["addr:postcode"],
  ]
    .map((part) => (part || "").trim())
    .filter(Boolean);
  return parts.length ? parts.join(", ") : undefined;
}

function buildSelectorFragment(selector: { key: string; value?: string; nameRegex?: string; requiresWebsite?: boolean }): string {
  let fragment = `["${selector.key}"`;
  if (selector.value) fragment += `="${selector.value}"`;
  fragment += "]";
  if (selector.nameRegex) fragment += `["name"~"${selector.nameRegex}",i]`;
  if (selector.requiresWebsite) fragment += `["website"]`;
  return fragment;
}

function buildQuery(selectors: { key: string; value?: string; nameRegex?: string; requiresWebsite?: boolean }[], lat: number, lon: number, radius: number): string {
  const union = selectors
    .map((selector) => `nwr${buildSelectorFragment(selector)}(around:${radius},${lat},${lon});`)
    .join("");
  return `[out:json][timeout:20];(${union});out center;`;
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number, signal?: AbortSignal): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onAbort = () => controller.abort();
  signal?.addEventListener("abort", onAbort);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", onAbort);
  }
}

async function geocodeCity(country: string, city: string, signal?: AbortSignal): Promise<ResolvedLocation> {
  const cacheKey = `${country}|${city}`.toLowerCase();
  const cached = geocodeCache.get(cacheKey);
  if (cached && cached.expires > now()) return cached.value;

  const countryConfig = findCountry(country);
  if (!countryConfig) throw new Error("This country is not supported yet. Choose another country or add the lead manually.");

  const params = new URLSearchParams({
    q: city,
    format: "json",
    limit: "1",
    countrycodes: countryConfig.code.toLowerCase(),
    addressdetails: "0",
  });

  let lastError: unknown = null;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetchWithTimeout(
        `${NOMINATIM_URL}?${params.toString()}`,
        {
          headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
          cache: "no-store",
        },
        8000,
        signal,
      );
      if (res.status === 429 || res.status >= 500) {
        lastError = new Error(`Geocoding returned ${res.status}`);
        await sleep(jitter(400 * 2 ** attempt));
        continue;
      }
      if (!res.ok) throw new Error(`Geocoding returned ${res.status}`);
      const data = (await res.json()) as { lat?: string; lon?: string }[];
      if (!Array.isArray(data) || data.length === 0) {
        throw new Error(`City "${city}" was not found in ${country}. Check the spelling or add the lead manually.`);
      }
      const lat = Number(data[0].lat);
      const lon = Number(data[0].lon);
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) throw new Error("Geocoding returned invalid coordinates.");
      const value: ResolvedLocation = {
        country: countryConfig.name,
        countryCode: countryConfig.code,
        city: city.trim(),
        region: countryConfig.region,
        lat,
        lon,
      };
      geocodeCache.set(cacheKey, { expires: now() + CACHE_TTL, value });
      return value;
    } catch (error) {
      if (signal?.aborted) throw new Error("Search cancelled.");
      lastError = error;
      if (attempt < 2) await sleep(jitter(400 * 2 ** attempt));
    }
  }
  throw new Error(
    lastError instanceof Error ? lastError.message : "Could not find this city. Check the spelling or add the lead manually.",
  );
}

async function fetchOverpass(query: string, signal?: AbortSignal): Promise<FetchResult> {
  const cacheKey = query;
  const cached = overpassCache.get(cacheKey);
  if (cached && cached.expires > now()) {
    return { elements: cached.value, failed: false };
  }

  let lastError: unknown = null;
  let hadPartial = false;
  const partial: OverpassElement[] = [];

  for (const endpoint of OVERPASS_ENDPOINTS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      if (signal?.aborted) return { elements: partial, warning: "Search cancelled.", failed: partial.length === 0 };
      try {
        const res = await fetchWithTimeout(
          endpoint,
          {
            method: "POST",
            headers: {
              "Content-Type": "application/x-www-form-urlencoded",
              Accept: "application/json",
              "User-Agent": USER_AGENT,
            },
            body: new URLSearchParams({ data: query }),
            cache: "no-store",
          },
          20_000,
          signal,
        );

        if (res.status === 429 || res.status === 500 || res.status === 502 || res.status === 503 || res.status === 504) {
          lastError = new Error(`OpenStreetMap returned ${res.status}`);
          await sleep(jitter(500 * 2 ** attempt));
          continue;
        }
        if (!res.ok) {
          lastError = new Error(`OpenStreetMap returned ${res.status}`);
          break;
        }

        const data = (await res.json()) as { elements?: OverpassElement[] };
        const elements = Array.isArray(data.elements) ? data.elements : [];
        if (elements.length > 0) {
          overpassCache.set(cacheKey, { expires: now() + CACHE_TTL, value: elements });
        }
        return { elements, failed: false };
      } catch (error) {
        if (signal?.aborted) return { elements: partial, warning: "Search cancelled.", failed: partial.length === 0 };
        lastError = error;
        await sleep(jitter(500 * 2 ** attempt));
      }
    }
  }

  if (partial.length > 0) {
    return { elements: partial, warning: "The map service was partly unavailable. Showing the results found so far.", failed: false };
  }
  return {
    elements: [],
    warning:
      lastError instanceof Error
        ? `Public map service did not respond (${lastError.message}). Try again in a minute, or add a lead manually.`
        : "Public map service did not respond. Try again in a minute, or add a lead manually.",
    failed: true,
  };
}

function leadKey(business: string, city: string): string {
  return `${business.trim().toLowerCase()}|${city.trim().toLowerCase()}`;
}

function scoreLead(lead: Omit<Lead, "id" | "createdAt" | "source" | "status">): number {
  return (lead.website ? 2 : 0) + (lead.phone ? 2 : 0) + (lead.email ? 2 : 0) + (lead.address ? 1 : 0) + (lead.country ? 1 : 0);
}

function candidateFromElement(
  element: OverpassElement,
  category: (typeof CATEGORIES)[number],
  location: ResolvedLocation,
): Candidate | null {
  const tags = element.tags || {};
  const business = (tags.name || "").trim();
  if (!business) return null;

  const website = normalizeWebsite(tags.website || tags["contact:website"] || tags.url);
  const email = normalizeEmail(tags.email || tags["contact:email"]);
  const phone = normalizePhone(
    tags.phone || tags["contact:phone"] || tags["contact:mobile"] || tags["contact:whatsapp"],
    location.country,
  );
  if (!website && !email && !phone) return null;

  const address = joinAddress(tags);
  const lead: Omit<Lead, "id" | "createdAt" | "source" | "status"> = {
    business: business.slice(0, 120),
    category: category.label,
    city: location.city,
    country: location.country,
    countryCode: location.countryCode,
    address,
    region: location.region,
    website,
    email,
    phone,
    emailSource: email ? "listing" : undefined,
    score: 0,
    sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
  };
  const score = scoreLead(lead);
  return { ...lead, id: uid("lead"), score, source: "openstreetmap", status: "new", createdAt: nowIso() } as Candidate;
}

const BAD_EMAIL = /(example|sentry|wixpress|domain|yourname|sitename|placeholder|no-?reply|@2x|\.png|\.jpg|\.jpeg|\.webp|\.svg|\.gif)/i;
const BLOCKED_HOSTS = /(facebook|instagram|linkedin|twitter|x\.com|youtube|tiktok|wa\.me|whatsapp|linktr\.ee|google\.com\/maps|zomato|swiggy|tripadvisor|booking\.com)/i;

function isSafeUrl(rawUrl: string): boolean {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return false;
    if (url.username || url.password) return false;
    const host = url.hostname.toLowerCase();
    if (host === "localhost" || host === "0.0.0.0" || host === "::1") return false;
    if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
      const parts = host.split(".").map(Number);
      if (parts[0] === 10) return false;
      if (parts[0] === 127) return false;
      if (parts[0] === 169 && parts[1] === 254) return false;
      if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return false;
      if (parts[0] === 192 && parts[1] === 168) return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function fetchWebsiteHtml(rawUrl: string, signal?: AbortSignal): Promise<string | undefined> {
  if (!isSafeUrl(rawUrl)) return undefined;
  let current = rawUrl;
  for (let hop = 0; hop < 5; hop++) {
    if (signal?.aborted) return undefined;
    if (!isSafeUrl(current)) return undefined;
    try {
      const res = await fetchWithTimeout(
        current,
        {
          headers: { "User-Agent": USER_AGENT, Accept: "text/html,application/xhtml+xml" },
          redirect: "manual",
          cache: "no-store",
        },
        3500,
        signal,
      );
      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get("location");
        if (!location) return undefined;
        current = new URL(location, current).toString();
        continue;
      }
      if (!res.ok) return undefined;
      const contentType = res.headers.get("content-type") || "";
      if (!contentType.toLowerCase().includes("html")) return undefined;
      const reader = res.body?.getReader();
      if (!reader) return undefined;
      const chunks: Uint8Array[] = [];
      let total = 0;
      while (total < MAX_HTML_BYTES) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          chunks.push(value);
          total += value.byteLength;
          if (total >= MAX_HTML_BYTES) break;
        }
      }
      try {
        await reader.cancel();
      } catch {
        // ignore
      }
      const bytes = new Uint8Array(total > MAX_HTML_BYTES ? MAX_HTML_BYTES : total);
      let offset = 0;
      for (const chunk of chunks) {
        const slice = chunk.subarray(0, Math.min(chunk.byteLength, bytes.byteLength - offset));
        bytes.set(slice, offset);
        offset += slice.byteLength;
        if (offset >= bytes.byteLength) break;
      }
      return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
    } catch {
      return undefined;
    }
  }
  return undefined;
}

export async function findEmailOnWebsite(rawUrl: string, signal?: AbortSignal): Promise<string | undefined> {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (BLOCKED_HOSTS.test(url.hostname)) return undefined;
    const html = await fetchWebsiteHtml(rawUrl, signal);
    if (!html) return undefined;
    const matches = html.match(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi) || [];
    for (const match of matches) {
      const email = match.toLowerCase();
      if (email.length <= 80 && !BAD_EMAIL.test(email)) return email;
    }
    return undefined;
  } catch {
    return undefined;
  }
}

export async function enrichLeads(leads: Lead[], signal?: AbortSignal): Promise<{ leads: Lead[]; enriched: number }> {
  const targets = leads.filter((lead) => lead.website && !lead.email).slice(0, 10);
  if (targets.length === 0) return { leads, enriched: 0 };

  let index = 0;
  let enriched = 0;
  const results = new Map<string, string | undefined>();

  async function worker() {
    while (index < targets.length) {
      if (signal?.aborted) return;
      const current = targets[index++];
      const found = await findEmailOnWebsite(current.website as string, signal);
      results.set(current.id, found);
      if (found) enriched += 1;
    }
  }

  await Promise.all(Array.from({ length: Math.min(ENRICH_CONCURRENCY, targets.length) }, () => worker()));

  const enrichedLeads = leads.map((lead) => {
    const found = results.get(lead.id);
    if (!found) return lead;
    return { ...lead, email: found, emailSource: "website" as const };
  });

  return { leads: enrichedLeads, enriched };
}

export async function researchLeads(
  criteria: LeadSearch,
  existing: Lead[],
  signal?: AbortSignal,
): Promise<LeadResearchResult> {
  let country = (criteria.country || "").trim();
  if (!country) {
    const matched = COUNTRIES.find((item) => item.cities.some((city) => city.toLowerCase() === String(criteria.city || "").trim().toLowerCase()));
    country = matched?.name || "India";
  }
  const countryConfig = findCountry(country);
  if (!countryConfig) throw new Error("Select a supported country from the list.");

  const city = (criteria.city || "").trim();
  if (city.length < 2) throw new Error("Enter a city name.");

  const category = findCategory(criteria.category);
  if (!category) throw new Error("Select a supported business category.");

  const limit = Math.min(25, Math.max(1, Math.trunc(Number(criteria.limit) || 5)));

  const cacheKey = JSON.stringify({ country, city, category: category.id, limit });
  const existingFlight = inFlight.get(cacheKey);
  if (existingFlight) return existingFlight;

  const promise = (async (): Promise<LeadResearchResult> => {
    const location = await geocodeCity(countryConfig.name, city, signal);
    const radii = [6000, 3500, 1800];
    let elements: OverpassElement[] = [];
    let warning: string | undefined;
    let failed = false;

    for (const radius of radii) {
      if (signal?.aborted) {
        return {
          leads: [],
          warning: "Search cancelled.",
          stats: { discovered: 0, duplicatesSkipped: 0, withWebsite: 0, withEmail: 0, withPhone: 0, enriched: 0, partial: false, cancelled: true },
        };
      }
      const query = buildQuery(category.selectors, location.lat, location.lon, radius);
      const result = await fetchOverpass(query, signal);
      if (result.elements.length > 0) {
        elements = result.elements;
        warning = result.warning;
        failed = false;
        break;
      }
      warning = result.warning;
      failed = result.failed;
      if (!result.failed) break;
    }

    if (failed && elements.length === 0) {
      throw new Error(warning || "Public map service did not respond. Try again in a minute, or add a lead manually.");
    }

    const existingKeys = new Set(existing.map((lead) => leadKey(lead.business, lead.city)));
    const localKeys = new Set<string>();
    const candidates: Candidate[] = [];
    let duplicatesSkipped = 0;

    for (const element of elements) {
      const candidate = candidateFromElement(element, category, location);
      if (!candidate) continue;
      const key = leadKey(candidate.business, candidate.city);
      if (existingKeys.has(key) || localKeys.has(key)) {
        duplicatesSkipped += 1;
        continue;
      }
      localKeys.add(key);
      candidates.push(candidate);
    }

    candidates.sort((a, b) => (b.score || 0) - (a.score || 0));
    const picked = candidates.slice(0, limit);

    const leads: Lead[] = picked.map(({ score: _score, ...lead }) => ({ ...lead, score: _score }));

    const stats: LeadResearchStats = {
      discovered: elements.length,
      duplicatesSkipped,
      withWebsite: leads.filter((lead) => lead.website).length,
      withEmail: leads.filter((lead) => lead.email).length,
      withPhone: leads.filter((lead) => lead.phone).length,
      enriched: 0,
      partial: Boolean(warning && warning.includes("partly")),
    };

    const finalWarning =
      leads.length === 0
        ? warning || "No new businesses with public contact details were found for that city and category. Try another category, or add a lead manually."
        : warning;

    return { leads, warning: finalWarning, stats };
  })();

  inFlight.set(cacheKey, promise);
  try {
    return await promise;
  } finally {
    inFlight.delete(cacheKey);
  }
}

export function normalizeLeadInput(input: Record<string, unknown>): Omit<Lead, "id" | "createdAt" | "source"> {
  const business = String(input.business || "").trim();
  const category = String(input.category || "").trim();
  const city = String(input.city || "").trim();
  const country = String(input.country || "").trim();
  const region: Region = country && country.toLowerCase() === "india" ? "india" : input.region === "india" ? "india" : "international";
  if (business.length < 2) throw new Error("Enter a business name.");
  if (category.length < 2) throw new Error("Enter a business category.");
  if (city.length < 2) throw new Error("Enter a city.");
  const countryHint = country || (region === "india" ? "India" : undefined);
  const dial = countryHint ? dialCodeForCountry(countryHint) : undefined;
  void dial;
  return {
    business: business.slice(0, 120),
    category: category.slice(0, 80),
    city: city.slice(0, 80),
    region,
    country: country || undefined,
    countryCode: country ? findCountry(country)?.code : undefined,
    address: typeof input.address === "string" ? input.address.trim().slice(0, 200) || undefined : undefined,
    website: normalizeWebsite(typeof input.website === "string" ? input.website : undefined),
    email: normalizeEmail(typeof input.email === "string" ? input.email : undefined),
    phone: normalizePhone(typeof input.phone === "string" ? input.phone : undefined, countryHint),
    status: "new",
    score: 0,
  };
}
