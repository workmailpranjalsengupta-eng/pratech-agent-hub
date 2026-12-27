import { logActivity, readDb, updateDb } from "./db";
import { AGENT_KEYS, AGENT_META } from "./agents";
import { DEFAULT_SEARCH, findCategory, findCountry, regionForCountry } from "./catalog";
import type {
  AgentKey,
  Approval,
  ApprovalStatus,
  Channel,
  Client,
  DB,
  Invoice,
  Lead,
  LeadSearch,
  Project,
  ProjectStatus,
  SiteDraft,
  SiteStyle,
  SiteTypeId,
} from "./types";
import { daysUntil, formatDate, formatMoney, nowIso, truncate, uid } from "./format";
import { buildContentDraft, buildOutreachDraft } from "./marketing";
import { buildSiteDraft, type SiteBrief } from "./site-builder";
import { emailConfigured, sendEmail } from "./ai";
import { enrichLeads, researchLeads } from "./leads";

const SIGNATURE = `Best regards,
Pranjal Sengupta
PRATECH
editornaitik4@gmail.com
+91 89815 38159`;

const PROJECT_STATUS_LABEL: Record<ProjectStatus, string> = {
  planning: "planning",
  in_progress: "in progress",
  review: "review",
  delivered: "delivered",
  on_hold: "on hold",
};

function touchAgent(db: DB, key: AgentKey): void {
  const agent = db.agents.find((item) => item.key === key);
  if (agent) agent.lastRunAt = nowIso();
}

function leadKey(business: string, city: string): string {
  return `${business.trim().toLowerCase()}|${city.trim().toLowerCase()}`;
}

export function normalizeCriteria(input: Record<string, unknown>): LeadSearch {
  const country = String(input.country || "").trim();
  const countryConfig = findCountry(country);
  if (!countryConfig) throw new Error("Select a supported country from the list.");
  const city = String(input.city || "").trim();
  if (city.length < 2) throw new Error("Enter a city name.");
  const category = findCategory(String(input.category || ""));
  if (!category) throw new Error("Select a supported business category.");
  const rawLimit = Number(input.limit);
  const limit = Math.min(25, Math.max(1, Number.isFinite(rawLimit) ? Math.trunc(rawLimit) : 5));
  return { country: countryConfig.name, city, category: category.id, region: regionForCountry(countryConfig.name), limit };
}

export async function runLeadResearch(input: Record<string, unknown>) {
  const criteria = normalizeCriteria(input);
  const before = await readDb();
  const found = await researchLeads(criteria, before.leads);
  const result = await updateDb((db) => {
    const keys = new Set(db.leads.map((lead) => leadKey(lead.business, lead.city)));
    let added = 0;
    for (const lead of found.leads) {
      const key = leadKey(lead.business, lead.city);
      if (keys.has(key)) continue;
      keys.add(key);
      db.leads.unshift(lead);
      added += 1;
    }
    db.settings.lastSearch = criteria;
    touchAgent(db, "leads");
    const message =
      added > 0
        ? `Found ${added} new lead${added === 1 ? "" : "s"} in ${criteria.city}, ${criteria.country}.`
        : found.warning || `No new leads in ${criteria.city} this time.`;
    logActivity(db, "leads", message, added > 0 ? "ok" : "info");
    return { added, message };
  });
  return { ...result, found: found.leads.length, warning: found.warning, stats: found.stats };
}

export async function runLeadEnrichment(input: Record<string, unknown>) {
  const leadIds = Array.isArray(input.leadIds) ? input.leadIds.map(String) : [];
  const before = await readDb();
  const targets = leadIds.length ? before.leads.filter((lead) => leadIds.includes(lead.id)) : before.leads;
  const { leads: enrichedLeads, enriched } = await enrichLeads(targets);
  const enrichedMap = new Map(enrichedLeads.map((lead) => [lead.id, lead]));
  await updateDb((db) => {
    let updated = 0;
    for (const lead of db.leads) {
      const next = enrichedMap.get(lead.id);
      if (next && next.email && next.email !== lead.email) {
        lead.email = next.email;
        lead.emailSource = next.emailSource;
        if (next.score !== undefined) lead.score = next.score;
        updated += 1;
      }
    }
    if (updated > 0) {
      logActivity(db, "leads", `Found public emails for ${updated} lead${updated === 1 ? "" : "s"}.`, "ok");
    }
  });
  return { enriched, message: enriched > 0 ? `Found ${enriched} public email${enriched === 1 ? "" : "s"}.` : "No new public emails were found." };
}

export async function addLead(input: Record<string, unknown>) {
  const { normalizeLeadInput } = await import("./leads");
  const clean = normalizeLeadInput(input);
  const lead: Lead = { ...clean, id: uid("lead"), source: "manual", createdAt: nowIso() };
  await updateDb((db) => {
    const exists = db.leads.some((item) => leadKey(item.business, item.city) === leadKey(lead.business, lead.city));
    if (exists) throw new Error("This lead already exists.");
    db.leads.unshift(lead);
    logActivity(db, "leads", `Added lead manually: ${lead.business}.`, "info");
  });
  return { lead, message: "Lead added." };
}

export async function updateLead(id: string, patch: Record<string, unknown>) {
  const allowed: Record<string, unknown> = {};
  if (typeof patch.status === "string" && ["new", "contacted", "replied", "won", "lost"].includes(patch.status)) {
    allowed.status = patch.status;
  }
  if (typeof patch.email === "string") allowed.email = patch.email.trim().toLowerCase() || undefined;
  if (typeof patch.phone === "string") allowed.phone = patch.phone.trim() || undefined;
  if (typeof patch.website === "string") allowed.website = patch.website.trim() || undefined;
  await updateDb((db) => {
    const lead = db.leads.find((item) => item.id === id);
    if (!lead) throw new Error("Lead not found.");
    Object.assign(lead, allowed);
  });
  return { message: "Lead updated." };
}

export async function deleteLead(id: string) {
  await updateDb((db) => {
    const index = db.leads.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Lead not found.");
    db.leads.splice(index, 1);
  });
  return { message: "Lead deleted." };
}

export async function createOutreach(input: Record<string, unknown>) {
  const leadId = String(input.leadId || "");
  const channel: Channel = input.channel === "whatsapp" ? "whatsapp" : "email";
  const kind = input.kind === "followup" ? "followup" : "outreach";
  const goal = typeof input.goal === "string" ? input.goal.trim().slice(0, 400) : "";

  const before = await readDb();
  const lead = before.leads.find((item) => item.id === leadId);
  if (!lead) throw new Error("Lead not found. Refresh and try again.");

  const draft = await buildOutreachDraft({ lead, channel, kind, goal });
  const approval: Approval = {
    id: uid("apr"),
    kind,
    channel,
    title: `${kind === "followup" ? "Follow-up" : "Outreach"} · ${lead.business}`,
    subject: draft.subject,
    body: draft.body,
    recipientName: lead.business,
    recipientEmail: lead.email,
    recipientPhone: lead.phone,
    leadId: lead.id,
    status: "draft",
    mode: draft.mode,
    createdAt: nowIso(),
  };

  await updateDb((db) => {
    db.approvals.unshift(approval);
    touchAgent(db, "marketing");
    logActivity(
      db,
      "marketing",
      `${kind === "followup" ? "Follow-up" : "Outreach"} draft ready for ${lead.business}.`,
      "info",
    );
  });

  const missing =
    channel === "email" && !lead.email
      ? " This lead has no public email, so copy the draft or use their website contact form."
      : channel === "whatsapp" && !lead.phone
        ? " This lead has no public phone number, so copy the draft through another channel."
        : "";
  return {
    approvalId: approval.id,
    approval,
    message: `Draft added to Approvals. Nothing has been sent.${missing}`,
  };
}

export async function createContent(input: Record<string, unknown>) {
  const topic = String(input.topic || "").trim();
  const draft = await buildContentDraft(topic);
  const approval: Approval = {
    id: uid("apr"),
    kind: "content",
    channel: "instagram",
    title: draft.title,
    subject: draft.title,
    body: draft.body,
    status: "draft",
    mode: draft.mode,
    createdAt: nowIso(),
  };
  await updateDb((db) => {
    db.approvals.unshift(approval);
    touchAgent(db, "marketing");
    logActivity(db, "marketing", `Content ideas ready: ${truncate(topic, 50)}.`, "info");
  });
  return { approvalId: approval.id, approval, message: "Content ideas added to Approvals. Nothing has been posted." };
}

export async function updateApproval(
  id: string,
  patch: { body?: unknown; subject?: unknown; status?: unknown },
) {
  const allowedStatus: ApprovalStatus[] = ["draft", "approved", "rejected", "sent"];
  await updateDb((db) => {
    const approval = db.approvals.find((item) => item.id === id);
    if (!approval) throw new Error("Draft not found.");
    if (typeof patch.body === "string") {
      const body = patch.body.trim();
      if (!body) throw new Error("Message body cannot be empty.");
      approval.body = body.slice(0, 8000);
      approval.updatedAt = nowIso();
    }
    if (typeof patch.subject === "string") {
      approval.subject = patch.subject.trim().slice(0, 200) || undefined;
      approval.updatedAt = nowIso();
    }
    if (typeof patch.status === "string" && allowedStatus.includes(patch.status as ApprovalStatus)) {
      const next = patch.status as ApprovalStatus;
      approval.status = next;
      approval.updatedAt = nowIso();
      if (next === "sent" && !approval.sentAt) approval.sentAt = nowIso();
      if (next === "approved" || next === "rejected" || next === "sent") {
        const agent: AgentKey = approval.kind === "content" ? "marketing" : approval.kind === "reminder" ? "clients" : "marketing";
        const label = next === "approved" ? "Approved" : next === "rejected" ? "Rejected" : "Marked as sent";
        logActivity(db, agent, `${label}: ${truncate(approval.title, 70)}.`, next === "rejected" ? "warn" : "ok");
      }
    }
  });
  return { message: "Draft updated." };
}

export async function deleteApproval(id: string) {
  await updateDb((db) => {
    const index = db.approvals.findIndex((item) => item.id === id);
    if (index === -1) throw new Error("Draft not found.");
    db.approvals.splice(index, 1);
  });
  return { message: "Draft deleted." };
}

export async function sendApproval(id: string) {
  const before = await readDb();
  const approval = before.approvals.find((item) => item.id === id);
  if (!approval) throw new Error("Draft not found.");
  if (approval.status !== "approved") throw new Error("Approve this draft before sending.");
  if (approval.channel !== "email") throw new Error("This draft is not an email. Open it in WhatsApp or copy it instead.");
  if (!approval.recipientEmail) throw new Error("This draft has no recipient email.");
  if (!emailConfigured()) throw new Error("Email is not connected. Set RESEND_API_KEY and EMAIL_FROM, or open the draft in your email app.");
  if (!approval.subject) throw new Error("This email needs a subject.");

  const sent = await sendEmail({ to: approval.recipientEmail, subject: approval.subject, text: approval.body });
  if (!sent.ok) throw new Error(sent.error || "Email could not be sent.");

  await updateDb((db) => {
    const target = db.approvals.find((item) => item.id === id);
    if (target) {
      target.status = "sent";
      target.sentAt = nowIso();
      target.updatedAt = nowIso();
    }
    logActivity(
      db,
      approval.kind === "reminder" ? "clients" : "marketing",
      `Email sent to ${approval.recipientEmail}.`,
      "ok",
    );
  });
  return { message: `Email sent to ${approval.recipientEmail}.` };
}

export async function addClient(input: Record<string, unknown>) {
  const name = String(input.name || "").trim();
  if (name.length < 2) throw new Error("Enter the client contact name.");
  const client: Client = {
    id: uid("client"),
    name: name.slice(0, 120),
    company: String(input.company || "").trim().slice(0, 120) || undefined,
    email: String(input.email || "").trim().toLowerCase().slice(0, 160) || undefined,
    phone: String(input.phone || "").trim().slice(0, 40) || undefined,
    region: input.region === "international" ? "international" : "india",
    notes: String(input.notes || "").trim().slice(0, 500) || undefined,
    createdAt: nowIso(),
  };
  await updateDb((db) => {
    db.clients.unshift(client);
    logActivity(db, "clients", `Added client: ${client.company || client.name}.`, "info");
  });
  return { client, message: "Client added." };
}

export async function addProject(input: Record<string, unknown>) {
  const clientId = String(input.clientId || "");
  const name = String(input.name || "").trim();
  if (name.length < 2) throw new Error("Enter a project name.");
  const status = ["planning", "in_progress", "review", "delivered", "on_hold"].includes(String(input.status))
    ? (String(input.status) as ProjectStatus)
    : "planning";
  const amount = Math.max(0, Number(input.amount) || 0);
  const currency = input.currency === "USD" ? "USD" : "INR";
  const deadline = typeof input.deadline === "string" && input.deadline ? input.deadline.slice(0, 10) : undefined;

  const before = await readDb();
  if (!before.clients.some((client) => client.id === clientId)) throw new Error("Select a client first.");

  const project: Project = {
    id: uid("proj"),
    clientId,
    name: name.slice(0, 140),
    status,
    deadline,
    amount,
    currency,
    createdAt: nowIso(),
  };
  await updateDb((db) => {
    db.projects.unshift(project);
    logActivity(db, "clients", `Added project: ${project.name}.`, "info");
  });
  return { project, message: "Project added." };
}

export async function updateProject(id: string, patch: Record<string, unknown>) {
  const before = await readDb();
  let targetName = "";
  await updateDb((db) => {
    const project = db.projects.find((item) => item.id === id);
    if (!project) throw new Error("Project not found.");
    targetName = project.name;
    if (typeof patch.status === "string" && ["planning", "in_progress", "review", "delivered", "on_hold"].includes(patch.status)) {
      project.status = patch.status as ProjectStatus;
    }
    if (typeof patch.deadline === "string") project.deadline = patch.deadline || undefined;
    if (patch.amount !== undefined && Number.isFinite(Number(patch.amount))) project.amount = Math.max(0, Number(patch.amount));
  });
  void before;
  return { message: `${targetName || "Project"} updated.` };
}

export async function addInvoice(input: Record<string, unknown>) {
  const clientId = String(input.clientId || "");
  const projectId = typeof input.projectId === "string" && input.projectId ? input.projectId : undefined;
  const amount = Math.max(0, Number(input.amount) || 0);
  if (amount <= 0) throw new Error("Enter an invoice amount greater than zero.");
  const currency = input.currency === "USD" ? "USD" : "INR";
  const dueDate = typeof input.dueDate === "string" && input.dueDate ? input.dueDate.slice(0, 10) : undefined;
  const paymentLink = String(input.paymentLink || "").trim().slice(0, 500) || undefined;

  const before = await readDb();
  if (!before.clients.some((client) => client.id === clientId)) throw new Error("Select a client first.");
  if (projectId && !before.projects.some((project) => project.id === projectId && project.clientId === clientId)) {
    throw new Error("That project does not belong to this client.");
  }

  const invoice: Invoice = {
    id: uid("inv"),
    clientId,
    projectId,
    number: `PR-INV-${String(before.invoices.length + 1).padStart(4, "0")}`,
    amount,
    currency,
    dueDate,
    status: "unpaid",
    paymentLink,
    issuedAt: nowIso(),
  };
  await updateDb((db) => {
    db.invoices.unshift(invoice);
    logActivity(db, "clients", `Created invoice ${invoice.number} for ${formatMoney(invoice.amount, invoice.currency)}.`, "info");
  });
  return { invoice, message: `Invoice ${invoice.number} created.` };
}

export async function updateInvoice(id: string, patch: Record<string, unknown>) {
  await updateDb((db) => {
    const invoice = db.invoices.find((item) => item.id === id);
    if (!invoice) throw new Error("Invoice not found.");
    if (patch.status === "paid" || patch.status === "unpaid") {
      invoice.status = patch.status;
      invoice.paidAt = patch.status === "paid" ? nowIso() : undefined;
      logActivity(
        db,
        "clients",
        patch.status === "paid" ? `Invoice ${invoice.number} marked as paid.` : `Invoice ${invoice.number} marked as unpaid.`,
        patch.status === "paid" ? "ok" : "info",
      );
    }
    if (typeof patch.paymentLink === "string") invoice.paymentLink = patch.paymentLink.trim().slice(0, 500) || undefined;
    if (typeof patch.dueDate === "string") invoice.dueDate = patch.dueDate || undefined;
  });
  return { message: "Invoice updated." };
}

type ReminderType = "payment" | "update" | "review";

export async function createReminder(input: Record<string, unknown>) {
  const type = (["payment", "update", "review"].includes(String(input.type)) ? input.type : "") as ReminderType | "";
  if (!type) throw new Error("Choose a reminder type.");
  const clientId = String(input.clientId || "");
  const projectId = typeof input.projectId === "string" ? input.projectId : undefined;
  const invoiceId = typeof input.invoiceId === "string" ? input.invoiceId : undefined;

  const before = await readDb();
  const client = before.clients.find((item) => item.id === clientId);
  if (!client) throw new Error("Client not found.");

  let title = "";
  let subject = "";
  let body = "";
  let linkedProjectId: string | undefined;
  let linkedInvoiceId: string | undefined;

  if (type === "payment") {
    const invoice = before.invoices.find((item) => item.id === invoiceId && item.clientId === clientId);
    if (!invoice) throw new Error("Select an invoice for this client.");
    if (invoice.status === "paid") throw new Error("This invoice is already marked as paid.");
    linkedInvoiceId = invoice.id;
    title = `Payment reminder · ${invoice.number} · ${client.company || client.name}`;
    subject = `Friendly reminder: invoice ${invoice.number} from PRATECH`;
    body = `Hi ${client.name},

I hope you are doing well. This is a gentle reminder for invoice ${invoice.number} for ${formatMoney(invoice.amount, invoice.currency)}${invoice.dueDate ? `, due on ${formatDate(invoice.dueDate)}` : ""}.${invoice.paymentLink ? `\n\nYou can pay here: ${invoice.paymentLink}` : ""}

If you have already sent the payment, please ignore this note. If you need the invoice again or want to discuss anything, just reply.

${SIGNATURE}`;
  } else if (type === "update") {
    const project = before.projects.find((item) => item.id === projectId && item.clientId === clientId);
    if (!project) throw new Error("Select a project for this client.");
    linkedProjectId = project.id;
    title = `Project update · ${project.name} · ${client.company || client.name}`;
    subject = `Quick update on ${project.name}`;
    body = `Hi ${client.name},

A quick update on ${project.name}. The project is currently at the "${PROJECT_STATUS_LABEL[project.status]}" stage${project.deadline ? `, with the planned delivery date set for ${formatDate(project.deadline)}` : ""}.

Next step: [add the next step here before sending]

If you have any questions, just reply to this email.

${SIGNATURE}`;
  } else {
    const project = before.projects.find((item) => item.id === projectId && item.clientId === clientId);
    if (!project) throw new Error("Select a project for this review request.");
    linkedProjectId = project.id;
    title = `Review request · ${project.name} · ${client.company || client.name}`;
    subject = `Thank you for working with PRATECH`;
    body = `Hi ${client.name},

Thank you for working with PRATECH on ${project.name}. I hope you are happy with how it turned out.

If you feel comfortable, would you share a short, honest review about your experience? Only share what is true for you, and only if you want to. A quick reply to this email is enough.

Thank you for your time,
${SIGNATURE}`;
  }

  const approval: Approval = {
    id: uid("apr"),
    kind: "reminder",
    channel: "email",
    title,
    subject,
    body,
    recipientName: client.name,
    recipientEmail: client.email,
    recipientPhone: client.phone,
    clientId: client.id,
    projectId: linkedProjectId,
    invoiceId: linkedInvoiceId,
    status: "draft",
    mode: "template",
    createdAt: nowIso(),
  };

  await updateDb((db) => {
    db.approvals.unshift(approval);
    touchAgent(db, "clients");
    logActivity(db, "clients", `Drafted reminder for ${client.company || client.name}.`, "info");
  });
  const missing = !client.email ? " This client has no email saved, so copy the message or add an email first." : "";
  return { approvalId: approval.id, approval, message: `Reminder draft added to Approvals. Review it before sending.${missing}` };
}

export function normalizeSiteInput(input: Record<string, unknown>): SiteBrief {
  const businessName = String(input.businessName || "").trim();
  const category = String(input.category || "").trim();
  const city = String(input.city || "").trim();
  const goal = String(input.goal || "").trim();
  const style = (["midnight", "paper", "sunset"].includes(String(input.style)) ? input.style : "midnight") as SiteStyle;
  if (businessName.length < 2) throw new Error("Enter a business name.");
  if (category.length < 2) throw new Error("Enter a business category.");
  if (city.length < 2) throw new Error("Enter a city.");
  const siteTypeRaw = String(input.siteType || "auto");
  const siteType = (["auto", "business", "restaurant", "ecommerce", "portfolio", "booking", "landing"].includes(siteTypeRaw)
    ? siteTypeRaw
    : "auto") as SiteTypeId;
  const requirements = String(input.requirements || "").replace(/\r\n/g, "\n").trim().slice(0, 6000);
  const brandColorRaw = String(input.brandColor || "").trim();
  const brandColor = /^#[0-9a-fA-F]{6}$/.test(brandColorRaw) ? brandColorRaw : undefined;
  return {
    businessName: businessName.slice(0, 120),
    category: category.slice(0, 80),
    city: city.slice(0, 80),
    style,
    goal: (goal || "turn visitors into enquiries").slice(0, 200),
    phone: String(input.phone || "").trim().slice(0, 40) || undefined,
    email: String(input.email || "").trim().toLowerCase().slice(0, 160) || undefined,
    requirements: requirements || undefined,
    siteType,
    brandColor,
  };
}

export async function createSiteDraft(input: Record<string, unknown>, opts: { sourceLeadId?: string; clientId?: string } = {}) {
  const brief = normalizeSiteInput(input);
  const built = await buildSiteDraft(brief);
  const site: SiteDraft = {
    id: uid("site"),
    businessName: brief.businessName,
    category: brief.category,
    city: brief.city,
    style: brief.style,
    goal: brief.goal,
    html: built.html,
    mode: built.mode,
    requirements: brief.requirements,
    siteType: built.plan.siteType,
    brandColor: brief.brandColor,
    plan: built.plan,
    sourceLeadId: opts.sourceLeadId || undefined,
    clientId: opts.clientId || undefined,
    createdAt: nowIso(),
  };
  const pageCount = built.plan.pages.length;
  await updateDb((db) => {
    db.sites.unshift(site);
    touchAgent(db, "sites");
    logActivity(
      db,
      "sites",
      `Built a ${pageCount}-page website draft for ${brief.businessName} (${built.mode === "ai" ? "AI brief" : "template brief"}).`,
      "ok",
    );
  });
  return {
    site,
    siteId: site.id,
    message: `Draft ready: ${pageCount} page${pageCount === 1 ? "" : "s"} (${built.mode === "ai" ? "AI brief" : "template brief"}). Preview it, then download the HTML file.`,
  };
}

export async function updateAgentConfig(input: Record<string, unknown>) {
  const key = String(input.key || "") as AgentKey;
  if (!AGENT_KEYS.includes(key)) throw new Error("Unknown agent.");
  await updateDb((db) => {
    const agent = db.agents.find((item) => item.key === key);
    if (!agent) throw new Error("Agent not found.");
    if (typeof input.enabled === "boolean") agent.enabled = input.enabled;
    if (input.intervalMinutes !== undefined) {
      const value = Number(input.intervalMinutes);
      if (!Number.isFinite(value)) throw new Error("Enter a valid interval in minutes.");
      agent.intervalMinutes = Math.min(10_080, Math.max(15, Math.round(value)));
    }
  });
  return { message: `${AGENT_META[key].name} schedule saved.` };
}

async function logAgentNoWork(key: AgentKey, message: string) {
  await updateDb((db) => {
    touchAgent(db, key);
    logActivity(db, key, message, "info");
  });
  return { key, message };
}

export async function runAgent(inputKey: string) {
  const key = inputKey as AgentKey;
  if (!AGENT_KEYS.includes(key)) throw new Error("Unknown agent.");

  if (key === "leads") {
    const before = await readDb();
    const criteria = before.settings.lastSearch || DEFAULT_SEARCH;
    const result = await runLeadResearch(criteria);
    return { key, message: result.message };
  }

  if (key === "marketing") {
    const before = await readDb();
    const drafted = new Set(
      before.approvals.filter((item) => item.kind === "outreach" || item.kind === "followup").map((item) => item.leadId),
    );
    const candidates = before.leads
      .filter((lead) => lead.status === "new" && !drafted.has(lead.id) && (lead.email || lead.phone))
      .slice(0, 2);
    if (candidates.length === 0) return logAgentNoWork("marketing", "No new leads need a first draft right now.");
    let count = 0;
    for (const lead of candidates) {
      await createOutreach({
        leadId: lead.id,
        channel: lead.email ? "email" : "whatsapp",
        kind: "outreach",
      });
      count += 1;
    }
    return { key, message: `Prepared ${count} outreach draft${count === 1 ? "" : "s"} for approval.` };
  }

  if (key === "clients") {
    const before = await readDb();
    const recentCutoff = Date.now() - 3 * 86_400_000;
    const recentReminder = (predicate: (item: Approval) => boolean) =>
      before.approvals.some(
        (item) =>
          item.kind === "reminder" &&
          item.status !== "rejected" &&
          new Date(item.createdAt).getTime() >= recentCutoff &&
          predicate(item),
      );

    const jobs: Record<string, unknown>[] = [];
    for (const invoice of before.invoices) {
      if (invoice.status !== "unpaid" || !invoice.dueDate) continue;
      const due = daysUntil(invoice.dueDate);
      if (due === null || due > 3) continue;
      if (recentReminder((item) => item.invoiceId === invoice.id)) continue;
      jobs.push({ type: "payment", clientId: invoice.clientId, invoiceId: invoice.id });
    }
    for (const project of before.projects) {
      if (!project.deadline || project.status === "delivered") continue;
      const due = daysUntil(project.deadline);
      if (due === null || due > 3) continue;
      if (recentReminder((item) => item.projectId === project.id && item.title.startsWith("Project update"))) continue;
      jobs.push({ type: "update", clientId: project.clientId, projectId: project.id });
    }
    for (const project of before.projects) {
      if (project.status !== "delivered") continue;
      const alreadyAsked = before.approvals.some(
        (item) => item.kind === "reminder" && item.projectId === project.id && item.title.startsWith("Review request"),
      );
      if (alreadyAsked) continue;
      jobs.push({ type: "review", clientId: project.clientId, projectId: project.id });
    }

    const selected = jobs.slice(0, 6);
    if (selected.length === 0) {
      return logAgentNoWork("clients", "No payment, deadline or review reminders are due right now.");
    }
    let count = 0;
    for (const job of selected) {
      await createReminder(job);
      count += 1;
    }
    return { key, message: `Prepared ${count} client reminder draft${count === 1 ? "" : "s"} for approval.` };
  }

  const before = await readDb();
  const usedLeads = new Set(before.sites.map((site) => site.sourceLeadId).filter(Boolean) as string[]);
  const lead = before.leads.find((item) => !usedLeads.has(item.id));
  if (lead) {
    await createSiteDraft(
      {
        businessName: lead.business,
        category: lead.category,
        city: lead.city,
        style: "midnight",
        goal: "turn visitors into enquiries",
        phone: lead.phone || "",
        email: lead.email || "",
      },
      { sourceLeadId: lead.id },
    );
    return { key, message: `Built a website draft for ${lead.business}.` };
  }
  const usedClients = new Set(before.sites.map((site) => site.clientId).filter(Boolean) as string[]);
  const client = before.clients.find((item) => !usedClients.has(item.id));
  if (client) {
    await createSiteDraft(
      {
        businessName: client.company || client.name,
        category: "Business",
        city: client.region === "india" ? "India" : "International",
        style: "midnight",
        goal: "turn visitors into enquiries",
        phone: client.phone || "",
        email: client.email || "",
      },
      { clientId: client.id },
    );
    return { key, message: `Built a website draft for ${client.company || client.name}.` };
  }
  return logAgentNoWork("sites", "No lead or client is waiting for a site draft.");
}

export async function runDueAgents() {
  const db = await readDb();
  const now = Date.now();
  const due = db.agents.filter(
    (agent) =>
      agent.enabled &&
      (!agent.lastRunAt || now - new Date(agent.lastRunAt).getTime() >= agent.intervalMinutes * 60_000),
  );
  const ran: { key: AgentKey; message: string; failed?: boolean }[] = [];
  for (const agent of due) {
    try {
      ran.push(await runAgent(agent.key));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Agent run failed.";
      await updateDb((d) => {
        touchAgent(d, agent.key);
        logActivity(d, agent.key, `Run failed: ${truncate(message, 150)}`, "warn");
      });
      ran.push({ key: agent.key, message: `Failed: ${message}`, failed: true });
    }
  }
  return { ran, checked: db.agents.filter((agent) => agent.enabled).length };
}
