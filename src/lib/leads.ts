import { CATEGORIES, CITIES } from "./catalog";
import type { Lead, LeadSearch, Region } from "./types";
import { nowIso, uid } from "./format";

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

type OverpassElement = {
  type: string;
  id: number;
  tags?: Record<string, string>;
};

type Candidate = Lead & { score: number };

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
  "United Kingdom": { code: "44", min: 10, max: 10 },
  "United States": { code: "1", min: 10, max: 10 },
  "United Arab Emirates": { code: "971", min: 8, max: 9 },
  Singapore: { code: "65", min: 8, max: 8 },
  Canada: { code: "1", min: 10, max: 10 },
  Australia: { code: "61", min: 9, max: 9 },
};

/** Takes the first number from a list and adds a country code when the country is known. */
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
  const parts = [tags["addr:housenumber"], tags["addr:street"], tags["addr:suburb"], tags["addr:postcode"]]
    .map((part) => (part || "").trim())
    .filter(Boolean);
  return parts.length ? parts.join(", ") : undefined;
}

function buildQuery(category: (typeof CATEGORIES)[number], city: (typeof CITIES)[number]): string {
  return `[out:json][timeout:25];(nwr["${category.osmKey}"="${category.osmValue}"](around:6000,${city.lat},${city.lon}););out center;`;
}

async function fetchOverpass(query: string): Promise<OverpassElement[]> {
  let lastError: unknown = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-www-form-urlencoded",
          Accept: "application/json",
          "User-Agent": "PRATECH-AgentHub/1.0 (contact: editornaitik4@gmail.com)",
        },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(30_000),
        cache: "no-store",
      });
      if (!res.ok) {
        lastError = new Error(`OpenStreetMap returned ${res.status}`);
        continue;
      }
      const data = (await res.json()) as { elements?: OverpassElement[] };
      return Array.isArray(data.elements) ? data.elements : [];
    } catch (error) {
      lastError = error;
    }
  }
  throw new Error(
    `Public map service did not respond (${lastError instanceof Error ? lastError.message : "network error"}). Try again in a minute, or add a lead manually.`,
  );
}

const BAD_EMAIL = /(example|sentry|wixpress|domain|yourname|sitename|placeholder|no-?reply|@2x|\.png|\.jpg|\.jpeg|\.webp|\.svg|\.gif)/i;

async function findEmailOnWebsite(rawUrl: string): Promise<string | undefined> {
  try {
    const url = new URL(rawUrl);
    if (url.protocol !== "http:" && url.protocol !== "https:") return undefined;
    if (
      /(facebook|instagram|linkedin|twitter|x\.com|youtube|tiktok|wa\.me|whatsapp|linktr\.ee|google\.com\/maps|zomato|swiggy|tripadvisor|booking\.com)/i.test(
        url.hostname,
      )
    ) {
      return undefined;
    }
    const res = await fetch(url.toString(), {
      headers: {
        "User-Agent": "PRATECH-AgentHub/1.0 (contact: editornaitik4@gmail.com)",
        Accept: "text/html,application/xhtml+xml",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    if (!res.ok) return undefined;
    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("html")) return undefined;
    const html = (await res.text()).slice(0, 250_000);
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

function leadKey(business: string, city: string): string {
  return `${business.trim().toLowerCase()}|${city.trim().toLowerCase()}`;
}

function candidateFromElement(
  element: OverpassElement,
  category: (typeof CATEGORIES)[number],
  city: (typeof CITIES)[number],
): Candidate | null {
  const tags = element.tags || {};
  const business = (tags.name || "").trim();
  if (!business) return null;

  const website = normalizeWebsite(tags.website || tags["contact:website"] || tags.url);
  const email = normalizeEmail(tags.email || tags["contact:email"]);
  const phone = normalizePhone(
    tags.phone || tags["contact:phone"] || tags["contact:mobile"] || tags["contact:whatsapp"],
    city.country,
  );
  if (!website && !email && !phone) return null;

  const address = joinAddress(tags);
  const score = (website ? 2 : 0) + (phone ? 2 : 0) + (email ? 2 : 0) + (address ? 1 : 0);

  return {
    id: uid("lead"),
    business: business.slice(0, 120),
    category: category.label,
    city: city.name,
    country: city.country,
    address,
    region: city.region,
    website,
    email,
    phone,
    sourceUrl: `https://www.openstreetmap.org/${element.type}/${element.id}`,
    source: "openstreetmap",
    status: "new",
    createdAt: nowIso(),
    score,
  };
}

export async function researchLeads(
  criteria: LeadSearch,
  existing: Lead[],
): Promise<{ leads: Lead[]; warning?: string }> {
  const city = CITIES.find((item) => item.name.toLowerCase() === criteria.city.toLowerCase());
  if (!city) throw new Error("Select a supported city from the list.");
  const category = CATEGORIES.find((item) => item.id === criteria.category);
  if (!category) throw new Error("Select a supported business category.");

  const limit = Math.min(10, Math.max(1, Math.trunc(Number(criteria.limit) || 5)));
  const elements = await fetchOverpass(buildQuery(category, city));

  const existingKeys = new Set(existing.map((lead) => leadKey(lead.business, lead.city)));
  const localKeys = new Set<string>();
  const candidates: Candidate[] = [];

  for (const element of elements) {
    const candidate = candidateFromElement(element, category, city);
    if (!candidate) continue;
    const key = leadKey(candidate.business, candidate.city);
    if (existingKeys.has(key) || localKeys.has(key)) continue;
    localKeys.add(key);
    candidates.push(candidate);
  }

  candidates.sort((a, b) => b.score - a.score);
  const picked = candidates.slice(0, limit);

  // Look up a public email on up to four business websites. Never guess addresses.
  const toEnrich = picked.filter((lead) => lead.website && !lead.email).slice(0, 4);
  await Promise.all(
    toEnrich.map(async (lead) => {
      const found = await findEmailOnWebsite(lead.website as string);
      if (found) lead.email = found;
    }),
  );

  const leads: Lead[] = picked.map(({ score: _score, ...lead }) => lead);
  return {
    leads,
    warning:
      leads.length === 0
        ? "No new businesses with public contact details were found for that city and category. Try another category, or add a lead manually."
        : undefined,
  };
}

export function normalizeLeadInput(input: Record<string, unknown>): Omit<Lead, "id" | "createdAt" | "source"> {
  const business = String(input.business || "").trim();
  const category = String(input.category || "").trim();
  const city = String(input.city || "").trim();
  const region: Region = input.region === "international" ? "international" : "india";
  if (business.length < 2) throw new Error("Enter a business name.");
  if (category.length < 2) throw new Error("Enter a business category.");
  if (city.length < 2) throw new Error("Enter a city.");
  const country = typeof input.country === "string" ? input.country.trim().slice(0, 80) || undefined : undefined;
  const cityHint = CITIES.find((item) => item.name.toLowerCase() === city.toLowerCase())?.country;
  return {
    business: business.slice(0, 120),
    category: category.slice(0, 80),
    city: city.slice(0, 80),
    region,
    country,
    address: typeof input.address === "string" ? input.address.trim().slice(0, 200) || undefined : undefined,
    website: normalizeWebsite(typeof input.website === "string" ? input.website : undefined),
    email: normalizeEmail(typeof input.email === "string" ? input.email : undefined),
    phone: normalizePhone(
      typeof input.phone === "string" ? input.phone : undefined,
      country || cityHint || (region === "india" ? "India" : undefined),
    ),
    status: "new",
  };
}
