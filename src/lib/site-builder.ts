import { aiConfigured, aiText } from "./ai";
import { CATEGORIES } from "./catalog";
import type {
  SitePlan,
  SitePlanItem,
  SitePlanPage,
  SitePlanSection,
  SiteStyle,
  SiteTypeId,
} from "./types";
import { digitsOnly, escapeHtml, slugify } from "./format";

export type SiteBrief = {
  businessName: string;
  category: string;
  city: string;
  style: SiteStyle;
  goal: string;
  phone?: string;
  email?: string;
  requirements?: string;
  siteType?: SiteTypeId;
  brandColor?: string;
};

export type BuiltSite = {
  html: string;
  plan: SitePlan;
  mode: "template" | "ai";
};

type Theme = {
  bg: string;
  surface: string;
  text: string;
  muted: string;
  accent: string;
  accent2: string;
  line: string;
  hero: string;
  badge: string;
};

const THEMES: Record<SiteStyle, Theme> = {
  midnight: {
    bg: "#07090f",
    surface: "#10141f",
    text: "#f5f7ff",
    muted: "#9aa4bf",
    accent: "#7c6cff",
    accent2: "#35d0ba",
    line: "rgba(255,255,255,0.1)",
    hero: "radial-gradient(circle at 15% 15%, rgba(124,108,255,0.32), transparent 45%), radial-gradient(circle at 85% 20%, rgba(53,208,186,0.2), transparent 42%)",
    badge: "rgba(255,255,255,0.06)",
  },
  paper: {
    bg: "#f7f4ee",
    surface: "#fffdf8",
    text: "#1a1a1a",
    muted: "#5c5c5c",
    accent: "#e2572b",
    accent2: "#2d6a4f",
    line: "rgba(26,26,26,0.12)",
    hero: "radial-gradient(circle at 80% 10%, rgba(226,87,43,0.18), transparent 45%), radial-gradient(circle at 10% 40%, rgba(45,106,79,0.12), transparent 40%)",
    badge: "rgba(26,26,26,0.05)",
  },
  sunset: {
    bg: "#160a1f",
    surface: "#241033",
    text: "#fff4fb",
    muted: "#d7b8cf",
    accent: "#ff5c8a",
    accent2: "#ffb86b",
    line: "rgba(255,255,255,0.12)",
    hero: "radial-gradient(circle at 20% 10%, rgba(255,92,138,0.38), transparent 48%), radial-gradient(circle at 85% 30%, rgba(255,184,107,0.22), transparent 42%)",
    badge: "rgba(255,255,255,0.07)",
  },
};

const TYPE_LABELS: Record<Exclude<SiteTypeId, "auto">, string> = {
  business: "Business website",
  restaurant: "Restaurant / café website",
  ecommerce: "Online store",
  portfolio: "Portfolio website",
  booking: "Booking website",
  landing: "Landing page",
};

const FEATURE_COPY: Record<string, { label: string; text: string }> = {
  menu: { label: "Menu", text: "Show the real menu, prices and timings in one clear place." },
  booking: { label: "Booking / enquiry", text: "Make it easy to book a table, appointment or consultation." },
  shop: { label: "Product showcase", text: "Present products in a clean catalogue layout." },
  gallery: { label: "Gallery", text: "Add real photos of the place, team or work." },
  pricing: { label: "Pricing", text: "Show real packages and prices without surprises." },
  faq: { label: "FAQ", text: "Answer the questions customers ask most." },
  about: { label: "About / story", text: "Share the real story, team and location." },
  reviews: { label: "Reviews placeholder", text: "Add real feedback only after permission. No reviews are written for you." },
  contactForm: { label: "Contact form", text: "Use direct phone, WhatsApp or email actions; add a form service later if needed." },
  whatsapp: { label: "WhatsApp button", text: "One clear button for quick questions and bookings." },
  map: { label: "Location section", text: "Add a map link or embed when the real address is ready." },
  blog: { label: "Blog placeholder", text: "A blog system is not included in this draft yet." },
  seo: { label: "Basic SEO tags", text: "Title, description and social preview tags are included." },
  onePage: { label: "One-page layout", text: "Keep everything on a single scrolling page." },
};

const ALWAYS_FEATURES = ["Mobile-friendly layout", "Basic SEO tags"];

function cleanText(value: unknown, max = 400): string {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

function dedupe(items: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of items) {
    const key = item.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(item.trim());
  }
  return out;
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace("#", "");
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some((value) => Number.isNaN(value))) return `rgba(124,108,255,${alpha})`;
  return `rgba(${r},${g},${b},${alpha})`;
}

function getTheme(style: SiteStyle, brandColor?: string): Theme {
  const base = THEMES[style] || THEMES.midnight;
  if (!brandColor || !/^#[0-9a-fA-F]{6}$/.test(brandColor)) return base;
  return {
    ...base,
    accent: brandColor,
    hero: `radial-gradient(circle at 15% 15%, ${hexToRgba(brandColor, 0.3)}, transparent 45%), radial-gradient(circle at 85% 20%, ${hexToRgba(base.accent2, 0.2)}, transparent 42%)`,
  };
}

function servicesFor(category: string): { title: string; text: string }[] {
  const lower = category.toLowerCase();
  const found = CATEGORIES.find((item) => item.label.toLowerCase() === lower || item.id === lower);
  if (found) return found.services;
  return [
    { title: "What we do", text: "Add your main service here in one or two clear lines." },
    { title: "Why customers choose us", text: "Share the one thing that makes your business different." },
    { title: "How to get started", text: "Tell visitors the next step: call, message or visit." },
  ];
}

type Detection = {
  typeId: Exclude<SiteTypeId, "auto">;
  typeLabel: string;
  ids: string[];
  onePage: boolean;
  notes: string[];
};

const FEATURE_WORD =
  "(?:reviews?|testimonials?|feedback|ratings?|blog|blogs|articles?|news|journal|pricing|prices?|plans?|packages?|rates?|faq|faqs|questions?|gallery|photos?|images?|pictures?|menu|bookings?|appointments?|reservations?|shop|store|e-?commerce|products?|catalog(?:ue)?|contact form|enquiry form|inquiry form|forms?|maps?|locations?|directions|whatsapp|seo|landing page|one[- ]page)\\b";
const MODIFIERS = "(?:(?:a|an|the|any|online|fake|made[- ]up|invented)\\s+)*";
const NEGATED_REQUEST = new RegExp(
  `\\b(?:no|not|without|never|don'?t|do not|does not|doesn'?t|avoid|skip|exclude|excluding|except)\\b(?:\\s+(?:need\\s+(?:for\\s+)?|want|add|include|invent|make|create|use))?(?:\\s+${MODIFIERS})?${FEATURE_WORD}(?:\\s*(?:,|/|\\bor\\b|\\band\\b|&)\\s*${MODIFIERS}${FEATURE_WORD})*`,
  "gi",
);

/** Removes negated feature mentions (for example "no blog" or "do not invent reviews") before feature detection. */
function stripNegatedRequests(input: string): string {
  return input.replace(NEGATED_REQUEST, " ");
}

function detectRequirements(brief: SiteBrief): Detection {
  const req = `${stripNegatedRequests(brief.requirements || "")} ${brief.goal || ""}`.toLowerCase();
  const category = brief.category.toLowerCase();
  const requested = (brief.siteType || "auto") as SiteTypeId;
  const has = (pattern: RegExp) => pattern.test(req);

  const foodCategory = /restaurant|cafe|café|bakery/.test(category);
  const onePage = requested === "landing" || has(/\b(one[- ]page|single[- ]page|landing page)\b/);
  const shop = requested === "ecommerce" || has(/\b(shop|store|e-?commerce|products?|catalogue|catalog|sell online|cart|checkout|order online)\b/);
  const portfolio = requested === "portfolio" || has(/\b(portfolio|photograph|photographer|artist|showcase my work|creative work)\b/);
  const booking = requested === "booking" || has(/\b(book|booking|bookings|appointment|appointments|reservation|reserve|schedule|consultation)\b/);
  const menu = requested === "restaurant" || foodCategory || has(/\b(menu|dishes|drinks|cuisine)\b/);
  const gallery = requested === "portfolio" || has(/\b(gallery|photos?|images?|pictures?|portfolio)\b/);
  const pricing = has(/\b(pricing|prices?|plans?|packages?|rates?|price list)\b/);
  const faq = has(/\b(faq|faqs|questions?)\b/);
  const about = has(/\b(about|story|team|founder|who we are)\b/);
  const reviews = has(/\b(reviews?|testimonials?|feedback|ratings?)\b/);
  const blog = has(/\b(blog|articles?|news|journal)\b/);
  const contactForm = has(/\b(contact form|enquiry form|inquiry form|form)\b/);
  const whatsapp = has(/\b(whatsapp|whats app)\b/);
  const map = has(/\b(map|location|directions|address)\b/);
  const seo = has(/\b(seo|google|search engine)\b/);

  let typeId: Exclude<SiteTypeId, "auto">;
  if (requested !== "auto") typeId = requested;
  else if (onePage) typeId = "landing";
  else if (shop) typeId = "ecommerce";
  else if (foodCategory) typeId = "restaurant";
  else if (portfolio) typeId = "portfolio";
  else if (booking) typeId = "booking";
  else typeId = "business";

  const ids = dedupe(
    [
      menu && "menu",
      booking && "booking",
      shop && "shop",
      gallery && "gallery",
      pricing && "pricing",
      faq && "faq",
      about && "about",
      reviews && "reviews",
      contactForm && "contactForm",
      whatsapp && "whatsapp",
      map && "map",
      blog && "blog",
      seo && "seo",
      onePage && "onePage",
    ].filter(Boolean) as string[],
  );

  const notes: string[] = [];
  if (reviews) notes.push("Reviews were requested. No reviews were written. Add real customer feedback only after permission.");
  if (blog) notes.push("A blog was requested, but a blog system is not part of this draft yet.");

  return {
    typeId,
    typeLabel: TYPE_LABELS[typeId],
    ids,
    onePage,
    notes,
  };
}

function featureItems(ids: string[]): SitePlanItem[] {
  return ids
    .filter((id) => FEATURE_COPY[id])
    .map((id) => ({ title: FEATURE_COPY[id].label, text: FEATURE_COPY[id].text }))
    .slice(0, 6);
}

function makePage(name: string, intro: string, sections: SitePlanSection[]): SitePlanPage {
  return { name, slug: slugify(name) || "page", intro, sections };
}

function buildTemplatePlan(brief: SiteBrief, detection: Detection): SitePlan {
  const businessName = brief.businessName.trim();
  const category = brief.category.trim();
  const city = brief.city.trim();
  const goal = brief.goal.trim() || "turn visitors into enquiries";
  const services = servicesFor(category);
  const categoryLower = category.toLowerCase();
  const typeId = detection.typeId;

  const aboutPage = makePage(`About ${businessName}`, `A short introduction placeholder for ${businessName}.`, [
    {
      heading: "Our story",
      body: `${businessName} is a ${categoryLower} based in ${city}. Replace this paragraph with your real story before launch.`,
    },
    {
      heading: "What to add here",
      body: "These are the three things visitors usually want to know about a local business.",
      items: [
        { title: "Your story", text: "How and why you started." },
        { title: "Your team", text: "Who customers will meet or speak to." },
        { title: "Your promise", text: "What you want every customer to experience." },
      ],
    },
  ]);

  const contactPage = makePage("Contact", `Get in touch with ${businessName}.`, [
    {
      heading: "Get in touch",
      body: "Use the contact details below. Add your real opening hours, full address and response times before launch.",
    },
  ]);

  const pricingPage = makePage("Pricing", "A clear place for real prices and packages.", [
    {
      heading: "Packages",
      body: "No prices have been invented. Add your real packages and prices before launch.",
      items: [
        { title: "Option one", text: "Add the price and what is included." },
        { title: "Option two", text: "Add the price and what is included." },
        { title: "Option three", text: "Add the price and what is included." },
      ],
    },
  ]);

  const galleryPage = makePage("Gallery", "A place for real photos.", [
    {
      heading: "Gallery",
      body: "Replace these sample blocks with your own photos before launch.",
      items: Array.from({ length: 6 }, (_, i) => ({
        title: `Photo placeholder ${i + 1}`,
        text: "Replace with a real photo of your place, team, products or work.",
      })),
    },
  ]);

  const faqPage = makePage("FAQ", "Short answers to common questions.", [
    {
      heading: "Common questions",
      body: "These answers use only the details in this brief. Check and edit them before launch.",
      items: [
        { title: `How can I contact ${businessName}?`, text: "Use the phone, WhatsApp or email details on this site." },
        { title: "Where are you based?", text: `${businessName} is listed in ${city}. Add your full address and directions here.` },
        { title: "What are your opening hours?", text: "Add your real opening hours here before the site goes live." },
        { title: "Can I see prices?", text: "Add your real prices, or ask visitors to contact you for a quote." },
      ],
    },
  ]);

  let primaryPages: SitePlanPage[];
  if (typeId === "restaurant") {
    primaryPages = [
      makePage("Menu", "A clear look at what the kitchen and counter offer.", [
        {
          heading: "Menu highlights",
          body: "Sample menu sections. Replace with your real dishes, drinks and prices.",
          items: services,
        },
        {
          heading: "How to order",
          body: "Call, message on WhatsApp or visit in person. Add your real ordering, takeaway and timing details here.",
        },
      ]),
    ];
  } else if (typeId === "ecommerce") {
    primaryPages = [
      makePage("Shop", "A clean catalogue layout for products and ranges.", [
        {
          heading: "Featured ranges",
          body: "Sample categories for your products. Replace with real items, photos and prices.",
          items: [
            { title: "Everyday favourites", text: "Add your best-selling products here." },
            { title: "New arrivals", text: "Show new stock and seasonal picks." },
            { title: "Gift ideas", text: "Help visitors find quick presents." },
          ],
        },
        {
          heading: "How to order",
          body: "This concept shows products as a catalogue. Connect a store or payment tool when you want online checkout.",
        },
      ]),
    ];
  } else if (typeId === "portfolio") {
    primaryPages = [
      makePage("Work", "A clean space for selected projects and real results.", [
        {
          heading: "Selected work",
          body: "Replace these sample cards with real projects. No results or reviews have been invented.",
          items: [
            { title: "Project one", text: "What it was, what you did and what changed." },
            { title: "Project two", text: "Add a real case study and image here." },
            { title: "Project three", text: "Add a real case study and image here." },
          ],
        },
        {
          heading: "Start a project",
          body: "Tell visitors how to reach you and what happens next.",
        },
      ]),
    ];
  } else if (typeId === "booking") {
    primaryPages = [
      makePage("Services", "What visitors can book or ask about.", [
        {
          heading: "Services",
          body: "Sample services built from your business type. Replace with your real offer.",
          items: services,
        },
      ]),
      makePage("Booking", "A simple path from interest to a confirmed time.", [
        {
          heading: "How booking works",
          body: "No live calendar is connected in this draft. Use the contact buttons to request a time.",
          items: [
            { title: "1. Choose a service", text: "See what is available on the Services page." },
            { title: "2. Send a request", text: "Call, email or message on WhatsApp." },
            { title: "3. Confirm the time", text: "Add your real booking rules and response times here." },
          ],
        },
      ]),
    ];
  } else if (typeId === "landing") {
    primaryPages = [];
  } else {
    primaryPages = [
      makePage("Services", "What the business offers and how to get started.", [
        {
          heading: "Services",
          body: "Sample services built from your business type. Replace these with your real services and prices.",
          items: services,
        },
        {
          heading: "Next step",
          body: "Use the contact buttons to ask a question or request a quote.",
        },
      ]),
    ];
  }

  const homeSections: SitePlanSection[] = [];
  if (typeId === "landing") {
    const items = featureItems(detection.ids);
    homeSections.push({
      heading: "What this page offers",
      body: "Built from your brief. Replace this sample copy with your real offer before launch.",
      items: items.length > 0 ? items : services,
    });
    homeSections.push({
      heading: `About ${businessName}`,
      body: `${businessName} is a ${categoryLower} in ${city}. Replace this paragraph with your real story, team and location.`,
    });
  } else {
    homeSections.push({
      heading: "What we offer",
      body: `A quick look at ${businessName}. Replace these sample services with your real offer and prices before launch.`,
      items: services,
    });
    if (detection.ids.length > 0) {
      homeSections.push({
        heading: "Built around your brief",
        body: "These sections come from the requirements in your brief. Only the requested pieces are included.",
        items: featureItems(detection.ids).slice(0, 3),
      });
    }
  }

  const pages: SitePlanPage[] = [makePage("Home", "", homeSections), ...primaryPages];

  if (typeId !== "landing") {
    if (detection.ids.includes("pricing")) pages.push(pricingPage);
    if (detection.ids.includes("gallery")) pages.push(galleryPage);
    pages.push(aboutPage);
    if (detection.ids.includes("faq")) pages.push(faqPage);
    pages.push(contactPage);
  }

  const uniquePages: SitePlanPage[] = [];
  const seenSlugs = new Set<string>();
  for (const page of pages) {
    let slug = page.slug;
    while (seenSlugs.has(slug)) slug = `${slug}-${uniquePages.length + 1}`;
    seenSlugs.add(slug);
    uniquePages.push({ ...page, slug });
    if (uniquePages.length >= 8) break;
  }
  if (typeId !== "landing" && !uniquePages.some((page) => page.slug === "contact")) {
    if (uniquePages.length >= 8) uniquePages[uniquePages.length - 1] = contactPage;
    else uniquePages.push(contactPage);
  }

  const notes = [
    ...detection.notes,
    "This is a concept draft built from your brief. Check every line before launch.",
    "Built with the built-in requirements template. Connect an AI account to have AI plan pages and write custom copy.",
  ];

  return {
    siteType: detection.typeLabel,
    tone: "clear and friendly",
    tagline: `${businessName}, made easy to find and easy to choose.`,
    heroText: `A website concept built to ${goal}. Clear information, a fast mobile layout, and one obvious way to get in touch.`,
    features: dedupe([...detection.ids.map((id) => FEATURE_COPY[id]?.label).filter(Boolean) as string[], ...ALWAYS_FEATURES]),
    notes,
    pages: uniquePages,
  };
}

function parseCleanPlan(raw: string): unknown | null {
  let text = raw.trim();
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced) text = fenced[1].trim();
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(text.slice(start, end + 1));
  } catch {
    return null;
  }
}

function validateAiPlan(raw: string, template: SitePlan): SitePlan | null {
  const parsed = parseCleanPlan(raw);
  if (!parsed || typeof parsed !== "object") return null;
  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.pages)) return null;

  const pages: SitePlanPage[] = [];
  const usedSlugs = new Set<string>();
  for (const entry of obj.pages.slice(0, 8)) {
    if (!entry || typeof entry !== "object") continue;
    const record = entry as Record<string, unknown>;
    const name = cleanText(record.name, 60);
    if (!name) continue;
    let slug = slugify(name) || "page";
    while (usedSlugs.has(slug)) slug = `${slug}-${pages.length + 1}`;
    usedSlugs.add(slug);

    const sections: SitePlanSection[] = [];
    if (Array.isArray(record.sections)) {
      for (const sectionEntry of record.sections.slice(0, 4)) {
        if (!sectionEntry || typeof sectionEntry !== "object") continue;
        const sec = sectionEntry as Record<string, unknown>;
        const heading = cleanText(sec.heading, 120);
        const body = cleanText(sec.body, 650);
        if (!heading && !body) continue;
        let items: SitePlanItem[] | undefined;
        if (Array.isArray(sec.items)) {
          const cleanItems: SitePlanItem[] = [];
          for (const itemEntry of sec.items.slice(0, 6)) {
            if (!itemEntry || typeof itemEntry !== "object") continue;
            const item = itemEntry as Record<string, unknown>;
            const title = cleanText(item.title, 100);
            const text = cleanText(item.text, 220);
            if (title || text) cleanItems.push({ title: title || "Details", text });
          }
          if (cleanItems.length > 0) items = cleanItems;
        }
        sections.push({ heading: heading || "Overview", body: body || "", ...(items ? { items } : {}) });
      }
    }
    pages.push({ name, slug, intro: cleanText(record.intro, 350), sections });
  }

  if (pages.length === 0) return null;
  if (pages[0].slug !== "home") return null;
  if (pages.some((page) => page.sections.length === 0 && page.slug !== "contact")) return null;

  const contactTemplate = template.pages.find((page) => page.slug === "contact");
  if (contactTemplate && !pages.some((page) => page.slug === "contact")) {
    if (pages.length >= 8) pages[pages.length - 1] = contactTemplate;
    else pages.push(contactTemplate);
  }

  const templateFeatures = template.features.filter((feature) => ALWAYS_FEATURES.includes(feature));
  const aiFeatures = Array.isArray(obj.features)
    ? obj.features.map((value) => cleanText(value, 60)).filter(Boolean).slice(0, 8)
    : [];
  const features = dedupe([...template.features.filter((f) => !ALWAYS_FEATURES.includes(f)), ...aiFeatures, ...templateFeatures]).slice(0, 12);

  const aiNotes = Array.isArray(obj.notes)
    ? obj.notes.map((value) => cleanText(value, 220)).filter(Boolean).slice(0, 4)
    : [];

  return {
    siteType: cleanText(obj.siteType, 60) || template.siteType,
    tone: cleanText(obj.tone, 40) || template.tone,
    tagline: cleanText(obj.tagline, 140) || template.tagline,
    heroText: cleanText(obj.heroText, 500) || template.heroText,
    features,
    notes: dedupe([
      ...aiNotes,
      "AI read your brief and drafted this plan. Check every line before launch.",
      ...template.notes.filter((note) => note.includes("Reviews were requested") || note.includes("blog was requested")),
    ]),
    pages,
  };
}

async function planWithAi(brief: SiteBrief, template: SitePlan): Promise<SitePlan | null> {
  if (!aiConfigured()) return null;
  const system = [
    "You are the website planner for PRATECH, a founder-led web studio in India.",
    "Read the user's brief and return ONE JSON object only. No markdown or extra text.",
    "Schema: {",
    '"siteType": string, "tone": string, "tagline": string, "heroText": string,',
    '"features": string[], "notes": string[],',
    '"pages": [{"name": string, "intro": string, "sections": [{"heading": string, "body": string, "items": [{"title": string, "text": string}]}]}]',
    "}",
    "Rules:",
    "1. Pages must start with Home and include Contact last. Use 2 to 6 pages. Do not duplicate pages.",
    "2. Base the pages and sections only on the brief and the business details given. Follow the suggested pages and requested features when they fit.",
    "3. Never invent reviews, testimonials, awards, years of experience, staff names, statistics, prices, addresses, opening hours, phone numbers or emails.",
    "4. When a fact is unknown, write a clear placeholder such as 'Add your real ... here' or 'Ask us for current prices'.",
    "5. Do not include HTML. Plain text only. Headings under 10 words. Section body under 45 words. Each item text under 18 words. 2 to 4 items per section. 1 to 3 sections per page.",
    "6. On the Contact page, do not write contact details; the website adds the saved phone, email, WhatsApp and city automatically.",
    "7. If the brief asks for reviews, add a section that says real reviews should be added only after permission; do not write any review.",
    "8. Write in clear, simple English. Make the site feel specific to the business, not generic.",
  ].join(" ");

  const prompt = JSON.stringify({
    business: {
      name: brief.businessName,
      category: brief.category,
      city: brief.city,
      goal: brief.goal,
      phone: brief.phone || "(not given)",
      email: brief.email || "(not given)",
    },
    requirements: brief.requirements || "(no extra brief)",
    selectedType: brief.siteType || "auto",
    suggestedPages: template.pages.map((page) => page.name),
    detectedFeatures: template.features,
  });

  const reply = await aiText(system, prompt, 2600);
  if (!reply) return null;
  return validateAiPlan(reply, template);
}

export function renderSiteHtml(brief: SiteBrief, plan: SitePlan): string {
  const theme = getTheme(brief.style, brief.brandColor);
  const businessName = brief.businessName.trim();
  const category = brief.category.trim();
  const city = brief.city.trim();
  const email = (brief.email || "").trim();
  const phone = (brief.phone || "").trim();
  const waDigits = digitsOnly(phone);
  const safeName = escapeHtml(businessName);
  const safeCategory = escapeHtml(category);
  const safeCity = escapeHtml(city);
  const initial = escapeHtml(businessName.charAt(0).toUpperCase() || "B");
  const pageSlugs = plan.pages.map((page) => page.slug);
  const hasContactPage = pageSlugs.includes("contact");
  const contactTarget = hasContactPage ? "#contact" : "#contact-block";

  const secondaryCta = email
    ? `<a class="btn ghost" href="mailto:${escapeHtml(email)}">Email us</a>`
    : phone
      ? `<a class="btn ghost" href="tel:${escapeHtml(phone.replace(/[^\d+]/g, ""))}">Call us</a>`
      : `<a class="btn ghost" href="${contactTarget}">Get in touch</a>`;

  const contactBits = [
    phone ? `<a href="tel:${escapeHtml(phone.replace(/[^\d+]/g, ""))}">${escapeHtml(phone)}</a>` : "",
    email ? `<a href="mailto:${escapeHtml(email)}">${escapeHtml(email)}</a>` : "",
    `<span>${safeCity}</span>`,
  ].filter(Boolean);
  if (!phone && !email) {
    contactBits.unshift(`<span>Add your real phone and email here</span>`);
  }
  const contactLines = contactBits.join('<span class="dot">·</span>');

  const waButton =
    waDigits.length >= 8
      ? `<a class="btn" href="https://wa.me/${waDigits}?text=${encodeURIComponent(`Hello ${businessName}, I found your website and would like to know more.`)}" target="_blank" rel="noopener">Message on WhatsApp</a>`
      : email
        ? `<a class="btn" href="mailto:${escapeHtml(email)}?subject=${encodeURIComponent(`Enquiry for ${businessName}`)}">Send an enquiry</a>`
        : `<span class="btn ghost">Add your contact details here</span>`;

  const contactBlock = `<section class="section alt" id="contact-block">
    <div class="wrap">
      <p class="kicker">Contact</p>
      <h2>Talk to ${safeName}</h2>
      <p class="sub">Replace these details with your real phone, email, address and opening hours before launch.</p>
      <div class="contact-grid">
        <div class="contact-card">
          <h3>Contact details</h3>
          <div class="lines">${contactLines}</div>
          ${waButton}
        </div>
        <div class="contact-card">
          <h3>Concept draft note</h3>
          <p class="muted-text">This is a draft concept made by PRATECH from your brief. The text and details are placeholders for review. It is not a live business website yet.</p>
          <p class="muted-text">Want this built properly? Contact PRATECH at editornaitik4@gmail.com or +91 89815 38159.</p>
        </div>
      </div>
    </div>
  </section>`;

  function renderItems(items: SitePlanItem[]): string {
    return `<div class="grid">${items
      .map(
        (item, index) => `<article class="card">
          <span class="num">${String(index + 1).padStart(2, "0")}</span>
          <h3>${escapeHtml(item.title)}</h3>
          <p>${escapeHtml(item.text)}</p>
        </article>`,
      )
      .join("")}</div>`;
  }

  function renderSection(section: SitePlanSection, index: number): string {
    return `<section class="section${index % 2 === 1 ? " alt" : ""}">
      <div class="wrap">
        <h2>${escapeHtml(section.heading)}</h2>
        ${section.body ? `<p class="sub">${escapeHtml(section.body)}</p>` : ""}
        ${section.items && section.items.length > 0 ? renderItems(section.items) : ""}
      </div>
    </section>`;
  }

  const navLinks = plan.pages
    .filter((page) => page.slug !== "contact")
    .slice(0, 6)
    .map((page) => `<a href="#${page.slug}" data-nav="${page.slug}">${escapeHtml(page.name)}</a>`)
    .join("");

  const trustItems = plan.features
    .filter((feature) => !/seo|mobile/i.test(feature))
    .slice(0, 2)
    .map((feature) => `<span><i class="tick"></i>${escapeHtml(feature)}</span>`)
    .join("");
  const trustRow = `${trustItems}<span><i class="tick"></i>Mobile-friendly layout</span>`;

  const pagesHtml = plan.pages
    .map((page) => {
      const isHome = page.slug === "home";
      const showContact = page.slug === "contact" || (isHome && !hasContactPage);
      const sectionsHtml = page.sections.map((section, index) => renderSection(section, index)).join("");
      const pageTitle = `${page.name} — ${businessName}`;
      if (isHome) {
        return `<div class="page active" id="${page.slug}" data-title="${escapeHtml(pageTitle)}">
          <div class="hero">
            <div class="wrap">
              <span class="eyebrow">${safeCategory} · ${safeCity}</span>
              <h1>${escapeHtml(plan.tagline)}</h1>
              <p class="lead">${escapeHtml(plan.heroText)}</p>
              <div class="actions">
                <a class="btn" href="${contactTarget}">Get in touch</a>
                ${secondaryCta}
              </div>
              <div class="trust">${trustRow}</div>
            </div>
          </div>
          ${sectionsHtml}
          ${showContact ? contactBlock : ""}
        </div>`;
      }
      return `<div class="page" id="${page.slug}" data-title="${escapeHtml(pageTitle)}">
        <div class="page-head">
          <div class="wrap">
            <p class="kicker">${escapeHtml(plan.siteType)} · ${safeCity}</p>
            <h1>${escapeHtml(page.name)}</h1>
            ${page.intro ? `<p class="lead">${escapeHtml(page.intro)}</p>` : ""}
          </div>
        </div>
        ${sectionsHtml}
        ${showContact ? contactBlock : ""}
      </div>`;
    })
    .join("\n");

  const metaTitle = `${businessName} — ${plan.siteType} in ${city}`;
  const metaDescription = cleanText(`${plan.tagline} ${plan.heroText}`, 158);

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(metaTitle)}</title>
<meta name="description" content="${escapeHtml(metaDescription)}">
<meta property="og:title" content="${escapeHtml(metaTitle)}">
<meta property="og:description" content="${escapeHtml(metaDescription)}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary">
<style>
  :root { --bg:${theme.bg}; --surface:${theme.surface}; --text:${theme.text}; --muted:${theme.muted}; --accent:${theme.accent}; --accent2:${theme.accent2}; --line:${theme.line}; --badge:${theme.badge}; --hero:${theme.hero}; }
  * { box-sizing:border-box; }
  html { scroll-behavior:smooth; }
  body { margin:0; font-family:ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif; background:var(--bg); color:var(--text); line-height:1.6; -webkit-font-smoothing:antialiased; }
  a { color:inherit; }
  .wrap { width:min(1120px, calc(100% - 40px)); margin:0 auto; }
  .notice { background:var(--accent); color:#fff; font-size:12px; font-weight:700; letter-spacing:.08em; text-transform:uppercase; text-align:center; padding:9px 16px; }
  header { position:relative; z-index:2; }
  nav { display:flex; align-items:center; justify-content:space-between; gap:18px; padding:22px 0; }
  .brand { display:flex; align-items:center; gap:11px; font-weight:800; font-size:18px; letter-spacing:-.02em; text-decoration:none; flex-shrink:0; }
  .mark { width:36px; height:36px; border-radius:12px; display:grid; place-items:center; background:linear-gradient(135deg,var(--accent),var(--accent2)); color:#fff; font-weight:800; }
  .links { display:flex; align-items:center; gap:20px; font-size:14px; }
  .links a { text-decoration:none; color:var(--muted); white-space:nowrap; }
  .links a:hover, .links a.active { color:var(--text); }
  .btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:12px 20px; border-radius:999px; background:linear-gradient(120deg,var(--accent),var(--accent2)); color:#fff; text-decoration:none; font-weight:700; font-size:14px; border:1px solid transparent; }
  .btn.ghost { background:transparent; color:var(--text); border-color:var(--line); }
  .page { display:none; }
  .page.active { display:block; animation:fade .25s ease; }
  @keyframes fade { from { opacity:0; transform:translateY(4px); } to { opacity:1; transform:none; } }
  .hero, .page-head { position:relative; background:var(--hero); border-bottom:1px solid var(--line); overflow:hidden; }
  .hero { padding:86px 0 76px; }
  .hero:after { content:""; position:absolute; width:420px; height:420px; border-radius:50%; border:1px solid var(--line); right:-90px; bottom:-200px; box-shadow:0 0 0 60px var(--badge), 0 0 0 120px var(--badge); pointer-events:none; }
  .page-head { padding:58px 0 46px; }
  .eyebrow { display:inline-flex; align-items:center; gap:8px; padding:7px 13px; border-radius:999px; background:var(--badge); border:1px solid var(--line); font-size:12px; letter-spacing:.12em; text-transform:uppercase; color:var(--muted); }
  h1 { font-size:clamp(40px, 7vw, 74px); line-height:1.02; letter-spacing:-.045em; margin:22px 0 18px; max-width:900px; }
  .page-head h1 { font-size:clamp(36px, 5.5vw, 58px); margin:12px 0 14px; }
  .lead { color:var(--muted); font-size:clamp(17px, 2vw, 21px); max-width:680px; margin:0 0 30px; }
  .actions { display:flex; flex-wrap:wrap; gap:12px; }
  .trust { display:flex; flex-wrap:wrap; gap:10px 22px; margin-top:34px; color:var(--muted); font-size:13px; }
  .trust span { display:inline-flex; align-items:center; gap:8px; }
  .tick { width:6px; height:6px; border-radius:50%; background:var(--accent2); }
  .section { padding:68px 0; }
  .section.alt { background:var(--surface); border-top:1px solid var(--line); border-bottom:1px solid var(--line); }
  .kicker { color:var(--accent); font-weight:700; letter-spacing:.14em; text-transform:uppercase; font-size:12px; margin:0 0 8px; }
  h2 { font-size:clamp(26px, 3.6vw, 38px); line-height:1.12; letter-spacing:-.03em; margin:0 0 14px; max-width:760px; }
  .sub { color:var(--muted); max-width:660px; margin:0; font-size:16px; }
  .grid { display:grid; grid-template-columns:repeat(auto-fit, minmax(270px, 1fr)); gap:16px; margin-top:32px; }
  .card { background:var(--surface); border:1px solid var(--line); border-radius:20px; padding:24px; }
  .section.alt .card { background:var(--bg); }
  .card .num { font-size:12px; color:var(--accent2); font-weight:800; letter-spacing:.12em; }
  .card h3 { font-size:19px; letter-spacing:-.02em; margin:16px 0 8px; }
  .card p { color:var(--muted); margin:0; font-size:15px; }
  .contact-grid { display:grid; grid-template-columns:1.1fr .9fr; gap:18px; margin-top:28px; }
  .contact-card { background:var(--surface); border:1px solid var(--line); border-radius:22px; padding:26px; }
  .section.alt .contact-card { background:var(--bg); }
  .contact-card h3 { margin:0 0 10px; font-size:21px; letter-spacing:-.02em; }
  .contact-card .lines { display:flex; flex-wrap:wrap; align-items:center; color:var(--muted); font-size:15px; margin:8px 0 20px; }
  .contact-card a { text-decoration:underline; text-underline-offset:3px; }
  .muted-text { color:var(--muted); margin:0 0 12px; font-size:14px; }
  .dot { margin:0 9px; color:var(--muted); }
  footer { border-top:1px solid var(--line); padding:26px 0 38px; color:var(--muted); font-size:13px; }
  .footer-row { display:flex; flex-wrap:wrap; gap:10px 24px; justify-content:space-between; }
  @media (max-width: 820px) {
    .contact-grid { grid-template-columns:1fr; }
    nav { flex-wrap:wrap; gap:12px; padding:18px 0; }
    .links { width:100%; overflow-x:auto; padding-bottom:4px; gap:18px; }
    .links .btn { display:none; }
    .hero { padding:60px 0 56px; }
    .section { padding:52px 0; }
    .page-head { padding:42px 0 36px; }
  }
</style>
</head>
<body>
<div class="notice">Website concept draft by PRATECH · sample content for review</div>
<header>
  <div class="wrap">
    <nav>
      <a class="brand" href="#home"><span class="mark">${initial}</span>${safeName}</a>
      <div class="links">
        ${navLinks}
        <a class="btn" href="${contactTarget}">Get in touch</a>
      </div>
    </nav>
  </div>
</header>
<main>${pagesHtml}</main>
<footer>
  <div class="wrap footer-row">
    <span>${safeName} · ${safeCity}</span>
    <span>Concept draft by PRATECH · ${escapeHtml(plan.siteType)}</span>
  </div>
</footer>
<noscript><style>.page { display:block !important; }</style></noscript>
<script>
(function () {
  var pages = Array.prototype.slice.call(document.querySelectorAll('.page'));
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('[data-nav]'));
  if (pages.length === 0) return;
  function activate(page, scrollTarget) {
    pages.forEach(function (item) { item.classList.toggle('active', item === page); });
    var slug = page.id;
    navLinks.forEach(function (link) { link.classList.toggle('active', link.getAttribute('data-nav') === slug); });
    if (page.getAttribute('data-title')) document.title = page.getAttribute('data-title');
    if (scrollTarget) scrollTarget.scrollIntoView({ behavior: 'smooth', block: 'start' });
    else window.scrollTo(0, 0);
  }
  function route() {
    var raw = (location.hash || '#home').replace('#', '') || 'home';
    var target = null;
    for (var i = 0; i < pages.length; i += 1) { if (pages[i].id === raw) { target = pages[i]; break; } }
    if (target) { activate(target, null); return; }
    var element = document.getElementById(raw);
    if (element) {
      var page = element.closest ? element.closest('.page') : null;
      if (page) { activate(page, element); return; }
    }
    activate(pages[0], null);
  }
  window.addEventListener('hashchange', route);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', route);
  else route();
})();
</script>
</body>
</html>`;
}

export async function buildSiteDraft(brief: SiteBrief): Promise<BuiltSite> {
  const detection = detectRequirements(brief);
  const templatePlan = buildTemplatePlan(brief, detection);
  let plan = templatePlan;
  let mode: "template" | "ai" = "template";

  if (aiConfigured()) {
    const aiPlan = await planWithAi(brief, templatePlan);
    if (aiPlan) {
      plan = aiPlan;
      mode = "ai";
    } else {
      plan = {
        ...templatePlan,
        notes: [
          ...templatePlan.notes,
          "AI is connected but did not return a valid plan, so the built-in template was used.",
        ],
      };
    }
  }

  return { html: renderSiteHtml(brief, plan), plan, mode };
}
