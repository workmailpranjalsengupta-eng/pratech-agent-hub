export type Region = "india" | "international";

export type LeadStatus = "new" | "contacted" | "replied" | "won" | "lost";

export type Lead = {
  id: string;
  business: string;
  category: string;
  city: string;
  country?: string;
  countryCode?: string;
  address?: string;
  region: Region;
  website?: string;
  email?: string;
  phone?: string;
  emailSource?: "listing" | "website";
  score?: number;
  sourceUrl?: string;
  source: "openstreetmap" | "manual";
  status: LeadStatus;
  createdAt: string;
};

export type ApprovalKind = "outreach" | "followup" | "reminder" | "content";
export type Channel = "email" | "whatsapp" | "instagram";
export type ApprovalStatus = "draft" | "approved" | "rejected" | "sent";

export type Approval = {
  id: string;
  kind: ApprovalKind;
  channel: Channel;
  title: string;
  subject?: string;
  body: string;
  recipientName?: string;
  recipientEmail?: string;
  recipientPhone?: string;
  leadId?: string;
  clientId?: string;
  projectId?: string;
  invoiceId?: string;
  status: ApprovalStatus;
  mode: "template" | "ai";
  createdAt: string;
  updatedAt?: string;
  sentAt?: string;
};

export type Client = {
  id: string;
  name: string;
  company?: string;
  email?: string;
  phone?: string;
  region: Region;
  notes?: string;
  createdAt: string;
};

export type ProjectStatus = "planning" | "in_progress" | "review" | "delivered" | "on_hold";
export type Currency = "INR" | "USD";

export type Project = {
  id: string;
  clientId: string;
  name: string;
  status: ProjectStatus;
  deadline?: string;
  amount: number;
  currency: Currency;
  createdAt: string;
};

export type Invoice = {
  id: string;
  clientId: string;
  projectId?: string;
  number: string;
  amount: number;
  currency: Currency;
  dueDate?: string;
  status: "unpaid" | "paid";
  paymentLink?: string;
  issuedAt: string;
  paidAt?: string;
};

export type SiteStyle = "midnight" | "paper" | "sunset";

export type SiteTypeId = "auto" | "business" | "restaurant" | "ecommerce" | "portfolio" | "booking" | "landing";

export type SitePlanItem = {
  title: string;
  text: string;
};

export type SitePlanSection = {
  heading: string;
  body: string;
  items?: SitePlanItem[];
};

export type SitePlanPage = {
  name: string;
  slug: string;
  intro: string;
  sections: SitePlanSection[];
};

export type SitePlan = {
  siteType: string;
  tone: string;
  tagline: string;
  heroText: string;
  features: string[];
  notes: string[];
  pages: SitePlanPage[];
};

export type SiteDraft = {
  id: string;
  businessName: string;
  category: string;
  city: string;
  style: SiteStyle;
  goal: string;
  html: string;
  mode: "template" | "ai";
  requirements?: string;
  siteType?: string;
  brandColor?: string;
  plan?: SitePlan;
  sourceLeadId?: string;
  clientId?: string;
  createdAt: string;
};

export type AgentKey = "leads" | "marketing" | "clients" | "sites";

export type AgentConfig = {
  key: AgentKey;
  enabled: boolean;
  intervalMinutes: number;
  lastRunAt?: string;
};

export type Activity = {
  id: string;
  agent: AgentKey;
  message: string;
  level: "info" | "ok" | "warn";
  createdAt: string;
};

export type LeadSearch = {
  country: string;
  city: string;
  category: string;
  region: Region;
  limit: number;
};

export type LeadResearchStats = {
  discovered: number;
  duplicatesSkipped: number;
  withWebsite: number;
  withEmail: number;
  withPhone: number;
  enriched: number;
  partial: boolean;
  cancelled?: boolean;
};

export type LeadResearchResult = {
  leads: Lead[];
  warning?: string;
  stats: LeadResearchStats;
};

export type DB = {
  leads: Lead[];
  approvals: Approval[];
  clients: Client[];
  projects: Project[];
  invoices: Invoice[];
  sites: SiteDraft[];
  agents: AgentConfig[];
  activity: Activity[];
  settings: {
    lastSearch?: LeadSearch;
  };
};

export type RuntimeFlags = {
  ai: boolean;
  email: boolean;
  scheduler: boolean;
  storage: string;
};
