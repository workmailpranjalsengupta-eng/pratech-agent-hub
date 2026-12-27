import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import {
  addClient,
  addInvoice,
  addLead,
  addProject,
  createContent,
  createOutreach,
  createReminder,
  createSiteDraft,
  deleteApproval,
  deleteLead,
  runAgent,
  runLeadEnrichment,
  runLeadResearch,
  runDueAgents,
  sendApproval,
  updateAgentConfig,
  updateApproval,
  updateInvoice,
  updateLead,
  updateProject,
} from "@/lib/engine";

export const dynamic = "force-dynamic";

async function handleAction(body: Record<string, unknown>) {
  const type = String(body.type || "");
  switch (type) {
    case "leads.research":
      return runLeadResearch((body.criteria || {}) as Record<string, unknown>);
    case "leads.enrich":
      return runLeadEnrichment((body || {}) as Record<string, unknown>);
    case "leads.add":
      return addLead((body.lead || {}) as Record<string, unknown>);
    case "leads.update":
      return updateLead(String(body.id || ""), (body.patch || {}) as Record<string, unknown>);
    case "leads.delete":
      return deleteLead(String(body.id || ""));
    case "marketing.outreach":
      return createOutreach(body as Record<string, unknown>);
    case "marketing.content":
      return createContent(body as Record<string, unknown>);
    case "approvals.update":
      return updateApproval(String(body.id || ""), (body.patch || {}) as Record<string, unknown>);
    case "approvals.delete":
      return deleteApproval(String(body.id || ""));
    case "approvals.send":
      return sendApproval(String(body.id || ""));
    case "clients.add":
      return addClient((body.client || {}) as Record<string, unknown>);
    case "projects.add":
      return addProject((body.project || {}) as Record<string, unknown>);
    case "projects.update":
      return updateProject(String(body.id || ""), (body.patch || {}) as Record<string, unknown>);
    case "invoices.add":
      return addInvoice((body.invoice || {}) as Record<string, unknown>);
    case "invoices.update":
      return updateInvoice(String(body.id || ""), (body.patch || {}) as Record<string, unknown>);
    case "reminders.create":
      return createReminder((body.reminder || {}) as Record<string, unknown>);
    case "sites.generate":
      return createSiteDraft((body.input || {}) as Record<string, unknown>, {
        sourceLeadId: typeof body.sourceLeadId === "string" ? body.sourceLeadId : undefined,
        clientId: typeof body.clientId === "string" ? body.clientId : undefined,
      });
    case "agents.run":
      return runAgent(String(body.key || ""));
    case "agents.config":
      return updateAgentConfig((body.config || {}) as Record<string, unknown>);
    case "agents.run_due":
      return runDueAgents();
    default:
      throw new Error("Unknown action.");
  }
}

export async function POST(req: Request) {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request body." }, { status: 400 });
  }
  try {
    const result = await handleAction(body);
    return NextResponse.json({ ok: true, ...(result as Record<string, unknown>) });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Something went wrong." },
      { status: 400 },
    );
  }
}
