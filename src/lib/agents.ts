import type { AgentKey } from "./types";

export const AGENT_KEYS: AgentKey[] = ["leads", "marketing", "clients", "sites"];

export const AGENT_META: Record<
  AgentKey,
  {
    name: string;
    role: string;
    color: string;
    hex: string;
    description: string;
    workspace: string;
    cta: string;
  }
> = {
  leads: {
    name: "Lead Finder",
    role: "Finds new clients",
    color: "text-sky",
    hex: "#38BDF8",
    description:
      "Searches public business listings in Indian and foreign cities. Adds new leads with website, phone or email contact details.",
    workspace: "/leads",
    cta: "Open lead workspace",
  },
  marketing: {
    name: "Marketing",
    role: "Writes outreach and content",
    color: "text-violet",
    hex: "#A78BFA",
    description:
      "Writes personalised outreach drafts for each lead. Also makes content ideas for PRATECH. Every message waits for your approval.",
    workspace: "/marketing",
    cta: "Open marketing workspace",
  },
  clients: {
    name: "Client Manager",
    role: "Tracks clients and payments",
    color: "text-amber",
    hex: "#FBBF24",
    description:
      "Keeps clients, projects, deadlines and invoices in one place. Drafts payment reminders, project updates and review requests for you to approve.",
    workspace: "/clients",
    cta: "Open client workspace",
  },
  sites: {
    name: "Site Builder",
    role: "Builds website drafts",
    color: "text-emerald",
    hex: "#34D399",
    description:
      "Turns a lead or client brief into a complete single-page website draft. You can preview it and download the HTML file.",
    workspace: "/sites",
    cta: "Open site builder",
  },
};
