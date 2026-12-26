"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  ExternalLink,
  FileText,
  Loader2,
  Mail,
  Phone,
  Plus,
  ReceiptIndianRupee,
  Users,
} from "lucide-react";
import type { Client, Currency, DB, Invoice, Project, ProjectStatus, Region } from "@/lib/types";
import { callAction, fetchState } from "@/lib/client";
import { daysUntil, formatDate, formatMoney, truncate } from "@/lib/format";
import {
  Badge,
  Card,
  EmptyState,
  Notice,
  PageHeading,
  btnGhost,
  btnPrimary,
  inputClass,
  labelClass,
} from "@/components/ui";

type Toast = { tone: "ok" | "error" | "info"; text: string };

const PROJECT_STATUSES: { value: ProjectStatus; label: string }[] = [
  { value: "planning", label: "Planning" },
  { value: "in_progress", label: "In progress" },
  { value: "review", label: "In review" },
  { value: "delivered", label: "Delivered" },
  { value: "on_hold", label: "On hold" },
];

function statusLabel(status: ProjectStatus): string {
  return PROJECT_STATUSES.find((item) => item.value === status)?.label || status;
}

function deadlineInfo(date?: string): { label: string; tone: "red" | "amber" | "neutral" } {
  if (!date) return { label: "No deadline", tone: "neutral" };
  const days = daysUntil(date);
  if (days === null) return { label: formatDate(date), tone: "neutral" };
  if (days < 0) return { label: `${Math.abs(days)} day${Math.abs(days) === 1 ? "" : "s"} overdue · ${formatDate(date)}`, tone: "red" };
  if (days === 0) return { label: `Due today · ${formatDate(date)}`, tone: "red" };
  if (days <= 3) return { label: `Due in ${days} day${days === 1 ? "" : "s"} · ${formatDate(date)}`, tone: "amber" };
  return { label: formatDate(date), tone: "neutral" };
}

export default function ClientsClient({
  initialDb,
}: {
  initialDb: DB;
}) {
  const [db, setDb] = useState<DB>(initialDb);
  const [toast, setToast] = useState<Toast | null>(null);
  const [busySign, setBusySign] = useState<string | null>(null);
  const [showApprovalsLink, setShowApprovalsLink] = useState(false);

  const firstClientId = initialDb.clients[0]?.id || "";
  const [clientForm, setClientForm] = useState({
    name: "",
    company: "",
    email: "",
    phone: "",
    region: "india" as Region,
    notes: "",
  });
  const [projectForm, setProjectForm] = useState({
    clientId: firstClientId,
    name: "",
    status: "planning" as ProjectStatus,
    deadline: "",
    amount: "",
    currency: "INR" as Currency,
  });
  const [invoiceForm, setInvoiceForm] = useState({
    clientId: firstClientId,
    projectId: "",
    amount: "",
    currency: "INR" as Currency,
    dueDate: "",
    paymentLink: "",
  });

  const refresh = useCallback(async () => {
    try {
      const next = await fetchState();
      setDb(next.db);
      if (!next.db.clients.some((client) => client.id === projectForm.clientId)) {
        const fallback = next.db.clients[0]?.id || "";
        setProjectForm((prev) => ({ ...prev, clientId: fallback }));
      }
      if (!next.db.clients.some((client) => client.id === invoiceForm.clientId)) {
        const fallback = next.db.clients[0]?.id || "";
        setInvoiceForm((prev) => ({ ...prev, clientId: fallback, projectId: "" }));
      }
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not refresh data." });
    }
  }, [invoiceForm.clientId, projectForm.clientId]);

  const clientById = useMemo(() => {
    const map = new Map<string, Client>();
    for (const client of db.clients) map.set(client.id, client);
    return map;
  }, [db.clients]);

  const clientLabel = useCallback(
    (id: string) => {
      const client = clientById.get(id);
      if (!client) return "Unknown client";
      return client.company || client.name;
    },
    [clientById],
  );

  const stats = useMemo(() => {
    const activeProjects = db.projects.filter((project) => project.status !== "delivered" && project.status !== "on_hold").length;
    const unpaid = db.invoices.filter((invoice) => invoice.status === "unpaid");
    const overdue = unpaid.filter((invoice) => {
      if (!invoice.dueDate) return false;
      const days = daysUntil(invoice.dueDate);
      return days !== null && days < 0;
    }).length;
    return { activeProjects, unpaid: unpaid.length, overdue };
  }, [db.invoices, db.projects]);

  const invoiceProjects = useMemo(
    () => db.projects.filter((project) => project.clientId === invoiceForm.clientId),
    [db.projects, invoiceForm.clientId],
  );

  async function act(sign: string, body: Record<string, unknown>, okText: string, withApprovalsLink = false) {
    if (busySign) return null;
    setBusySign(sign);
    setToast(null);
    setShowApprovalsLink(withApprovalsLink);
    try {
      const res = await callAction<{ message?: string }>(body);
      await refresh();
      setToast({ tone: "ok", text: res.message || okText });
      return res;
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Something went wrong." });
      return null;
    } finally {
      setBusySign(null);
    }
  }

  async function addClient(event: React.FormEvent) {
    event.preventDefault();
    if (busySign) return;
    setBusySign("client");
    setToast(null);
    setShowApprovalsLink(false);
    try {
      const res = await callAction<{ message?: string; client?: Client }>({ type: "clients.add", client: clientForm });
      await refresh();
      if (res.client) {
        setProjectForm((prev) => ({ ...prev, clientId: res.client?.id || prev.clientId }));
        setInvoiceForm((prev) => ({ ...prev, clientId: res.client?.id || prev.clientId }));
      }
      setClientForm({ name: "", company: "", email: "", phone: "", region: "india", notes: "" });
      setToast({ tone: "ok", text: res.message || "Client added." });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not add client." });
    } finally {
      setBusySign(null);
    }
  }

  async function addProject(event: React.FormEvent) {
    event.preventDefault();
    if (busySign) return;
    setBusySign("project");
    setToast(null);
    setShowApprovalsLink(false);
    try {
      const res = await callAction<{ message?: string }>({
        type: "projects.add",
        project: { ...projectForm, amount: Number(projectForm.amount) || 0 },
      });
      await refresh();
      setProjectForm((prev) => ({ ...prev, name: "", deadline: "", amount: "" }));
      setToast({ tone: "ok", text: res.message || "Project added." });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not add project." });
    } finally {
      setBusySign(null);
    }
  }

  async function addInvoice(event: React.FormEvent) {
    event.preventDefault();
    if (busySign) return;
    setBusySign("invoice");
    setToast(null);
    setShowApprovalsLink(false);
    try {
      const res = await callAction<{ message?: string }>({
        type: "invoices.add",
        invoice: { ...invoiceForm, amount: Number(invoiceForm.amount) || 0 },
      });
      await refresh();
      setInvoiceForm((prev) => ({ ...prev, amount: "", dueDate: "", paymentLink: "", projectId: "" }));
      setToast({ tone: "ok", text: res.message || "Invoice created." });
    } catch (error) {
      setToast({ tone: "error", text: error instanceof Error ? error.message : "Could not create invoice." });
    } finally {
      setBusySign(null);
    }
  }

  async function updateProjectStatus(project: Project, status: ProjectStatus) {
    await act(`${project.id}-status`, { type: "projects.update", id: project.id, patch: { status } }, `${project.name} updated.`);
  }

  async function markInvoice(invoice: Invoice, status: "paid" | "unpaid") {
    await act(`${invoice.id}-status`, { type: "invoices.update", id: invoice.id, patch: { status } }, `Invoice ${invoice.number} updated.`);
  }

  async function reminder(type: "payment" | "update" | "review", input: { clientId: string; projectId?: string; invoiceId?: string }, sign: string) {
    await act(sign, { type: "reminders.create", reminder: { type, ...input } }, "Reminder draft added to Approvals.", true);
  }

  const noClients = db.clients.length === 0;

  return (
    <div>
      <PageHeading
        kicker="Client Manager agent"
        title="Clients, projects and payments"
        subtitle="Keep every client, deadline and invoice in one simple place. The agent drafts reminders; you approve each one before it is sent."
        right={
          <>
            <Badge tone="amber">{db.projects.length} projects</Badge>
            <Badge tone={stats.unpaid > 0 ? "red" : "green"}>{stats.unpaid} unpaid invoices</Badge>
          </>
        }
      />

      {toast ? (
        <div className="mb-5">
          <Notice tone={toast.tone === "ok" ? "green" : toast.tone === "error" ? "red" : "blue"} className="flex items-start justify-between gap-3">
            <span>{toast.text}</span>
            <div className="flex shrink-0 items-center gap-3">
              {showApprovalsLink ? (
                <Link href="/approvals" className="text-xs font-semibold underline underline-offset-2">Open Approvals</Link>
              ) : null}
              <button type="button" onClick={() => setToast(null)} className="text-xs opacity-60 hover:opacity-100">Dismiss</button>
            </div>
          </Notice>
        </div>
      ) : null}

      <div className="mb-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <MiniStat icon={<Users className="h-4 w-4 text-amber" aria-hidden="true" />} label="Clients" value={db.clients.length} hint="Total tracked" />
        <MiniStat icon={<CalendarClock className="h-4 w-4 text-sky" aria-hidden="true" />} label="Active projects" value={stats.activeProjects} hint="Not delivered or on hold" />
        <MiniStat icon={<FileText className="h-4 w-4 text-violet" aria-hidden="true" />} label="Unpaid invoices" value={stats.unpaid} hint="Still open" />
        <MiniStat icon={<AlertTriangle className="h-4 w-4 text-rose-300" aria-hidden="true" />} label="Overdue invoices" value={stats.overdue} hint="Past the due date" />
      </div>

      <div className="mb-6 grid gap-4 lg:grid-cols-2 2xl:grid-cols-3">
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-amber" aria-hidden="true" />
            <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Add a client</h2>
          </div>
          <form onSubmit={addClient} className="space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="client-name" className={labelClass}>Contact name *</label>
                <input id="client-name" required value={clientForm.name} onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })} className={inputClass} placeholder="Full name" />
              </div>
              <div>
                <label htmlFor="client-company" className={labelClass}>Business name</label>
                <input id="client-company" value={clientForm.company} onChange={(e) => setClientForm({ ...clientForm, company: e.target.value })} className={inputClass} placeholder="e.g. Blue Door Café" />
              </div>
              <div>
                <label htmlFor="client-email" className={labelClass}>Email</label>
                <input id="client-email" type="email" value={clientForm.email} onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })} className={inputClass} placeholder="name@business.com" />
              </div>
              <div>
                <label htmlFor="client-phone" className={labelClass}>Phone / WhatsApp</label>
                <input id="client-phone" value={clientForm.phone} onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })} className={inputClass} placeholder="+91..." />
              </div>
              <div>
                <label htmlFor="client-region" className={labelClass}>Region</label>
                <select id="client-region" value={clientForm.region} onChange={(e) => setClientForm({ ...clientForm, region: e.target.value as Region })} className={inputClass}>
                  <option value="india">India</option>
                  <option value="international">International</option>
                </select>
              </div>
              <div>
                <label htmlFor="client-notes" className={labelClass}>Notes</label>
                <input id="client-notes" value={clientForm.notes} onChange={(e) => setClientForm({ ...clientForm, notes: e.target.value })} className={inputClass} placeholder="Optional" />
              </div>
            </div>
            <button type="submit" disabled={busySign === "client"} className={`${btnPrimary} w-full`}>
              {busySign === "client" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
              Add client
            </button>
          </form>
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-sky" aria-hidden="true" />
            <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Add a project</h2>
          </div>
          {noClients ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-white/40">Add a client first.</p>
          ) : (
            <form onSubmit={addProject} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="project-client" className={labelClass}>Client *</label>
                  <select id="project-client" value={projectForm.clientId} onChange={(e) => setProjectForm({ ...projectForm, clientId: e.target.value })} className={inputClass}>
                    {db.clients.map((client) => (
                      <option key={client.id} value={client.id}>{client.company || client.name}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="project-name" className={labelClass}>Project name *</label>
                  <input id="project-name" required value={projectForm.name} onChange={(e) => setProjectForm({ ...projectForm, name: e.target.value })} className={inputClass} placeholder="e.g. Café website" />
                </div>
                <div>
                  <label htmlFor="project-status" className={labelClass}>Stage</label>
                  <select id="project-status" value={projectForm.status} onChange={(e) => setProjectForm({ ...projectForm, status: e.target.value as ProjectStatus })} className={inputClass}>
                    {PROJECT_STATUSES.map((status) => (
                      <option key={status.value} value={status.value}>{status.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="project-deadline" className={labelClass}>Deadline</label>
                  <input id="project-deadline" type="date" value={projectForm.deadline} onChange={(e) => setProjectForm({ ...projectForm, deadline: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="project-amount" className={labelClass}>Project value</label>
                  <input id="project-amount" type="number" min="0" step="1" value={projectForm.amount} onChange={(e) => setProjectForm({ ...projectForm, amount: e.target.value })} className={inputClass} placeholder="0" />
                </div>
                <div>
                  <label htmlFor="project-currency" className={labelClass}>Currency</label>
                  <select id="project-currency" value={projectForm.currency} onChange={(e) => setProjectForm({ ...projectForm, currency: e.target.value as Currency })} className={inputClass}>
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
              </div>
              <button type="submit" disabled={busySign === "project"} className={`${btnPrimary} w-full`}>
                {busySign === "project" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                Add project
              </button>
            </form>
          )}
        </Card>

        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <ReceiptIndianRupee className="h-4 w-4 text-violet" aria-hidden="true" />
            <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Create an invoice</h2>
          </div>
          {noClients ? (
            <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-white/40">Add a client first.</p>
          ) : (
            <form onSubmit={addInvoice} className="space-y-3">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor="invoice-client" className={labelClass}>Client *</label>
                  <select
                    id="invoice-client"
                    value={invoiceForm.clientId}
                    onChange={(e) => setInvoiceForm({ ...invoiceForm, clientId: e.target.value, projectId: "" })}
                    className={inputClass}
                  >
                    {db.clients.map((client) => (
                      <option key={client.id} value={client.id}>{client.company || client.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="invoice-project" className={labelClass}>Project (optional)</label>
                  <select id="invoice-project" value={invoiceForm.projectId} onChange={(e) => setInvoiceForm({ ...invoiceForm, projectId: e.target.value })} className={inputClass}>
                    <option value="">No project</option>
                    {invoiceProjects.map((project) => (
                      <option key={project.id} value={project.id}>{project.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="invoice-amount" className={labelClass}>Amount *</label>
                  <input id="invoice-amount" type="number" min="1" step="1" required value={invoiceForm.amount} onChange={(e) => setInvoiceForm({ ...invoiceForm, amount: e.target.value })} className={inputClass} placeholder="0" />
                </div>
                <div>
                  <label htmlFor="invoice-currency" className={labelClass}>Currency</label>
                  <select id="invoice-currency" value={invoiceForm.currency} onChange={(e) => setInvoiceForm({ ...invoiceForm, currency: e.target.value as Currency })} className={inputClass}>
                    <option value="INR">INR (₹)</option>
                    <option value="USD">USD ($)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="invoice-due" className={labelClass}>Due date</label>
                  <input id="invoice-due" type="date" value={invoiceForm.dueDate} onChange={(e) => setInvoiceForm({ ...invoiceForm, dueDate: e.target.value })} className={inputClass} />
                </div>
                <div>
                  <label htmlFor="invoice-link" className={labelClass}>Payment link</label>
                  <input id="invoice-link" value={invoiceForm.paymentLink} onChange={(e) => setInvoiceForm({ ...invoiceForm, paymentLink: e.target.value })} className={inputClass} placeholder="Paste a payment link" />
                </div>
              </div>
              <p className="text-[11px] leading-relaxed text-white/30">
                No payment service is connected. Paste a link from your payment app, or mark the invoice paid by hand.
              </p>
              <button type="submit" disabled={busySign === "invoice"} className={`${btnPrimary} w-full`}>
                {busySign === "invoice" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Plus className="h-4 w-4" aria-hidden="true" />}
                Create invoice
              </button>
            </form>
          )}
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[0.82fr_1.18fr]">
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-2">
            <Users className="h-4 w-4 text-amber" aria-hidden="true" />
            <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Clients</h2>
          </div>
          {db.clients.length === 0 ? (
            <EmptyState title="No clients yet" text="Add your first client above. Projects and invoices belong to a client." />
          ) : (
            <ul className="space-y-2.5">
              {db.clients.map((client) => (
                <li key={client.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-medium text-white/90">{client.company || client.name}</p>
                      {client.company ? <p className="text-xs text-white/40">{client.name}</p> : null}
                    </div>
                    <Badge tone={client.region === "india" ? "blue" : "violet"}>
                      {client.region === "india" ? "India" : "International"}
                    </Badge>
                  </div>
                  <div className="mt-2.5 space-y-1 text-xs text-white/50">
                    {client.email ? (
                      <a href={`mailto:${client.email}`} className="flex items-center gap-2 break-all transition hover:text-white">
                        <Mail className="h-3 w-3 shrink-0 text-white/30" aria-hidden="true" /> {client.email}
                      </a>
                    ) : null}
                    {client.phone ? (
                      <a href={`tel:${client.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 transition hover:text-white">
                        <Phone className="h-3 w-3 shrink-0 text-white/30" aria-hidden="true" /> {client.phone}
                      </a>
                    ) : null}
                    {client.notes ? <p className="pt-1 text-white/35">{truncate(client.notes, 140)}</p> : null}
                    {!client.email && !client.phone ? <p className="text-amber/70">No contact detail saved.</p> : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <div className="space-y-5">
          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CalendarClock className="h-4 w-4 text-sky" aria-hidden="true" />
                <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Projects and deadlines</h2>
              </div>
              <span className="text-xs text-white/30">{db.projects.length} total</span>
            </div>
            {db.projects.length === 0 ? (
              <EmptyState title="No projects yet" text="Add a project above with a deadline and value." />
            ) : (
              <ul className="space-y-2.5">
                {db.projects.map((project) => {
                  const info = deadlineInfo(project.deadline);
                  const updateSign = `${project.id}-update`;
                  const reviewSign = `${project.id}-review`;
                  const statusBusy = busySign === `${project.id}-status`;
                  const canReview = project.status === "delivered";
                  return (
                    <li key={project.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white/90">{project.name}</p>
                          <p className="mt-0.5 text-xs text-white/40">
                            {clientLabel(project.clientId)} · {formatMoney(project.amount, project.currency)}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={info.tone}>{info.label}</Badge>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <select
                          aria-label={`Stage for ${project.name}`}
                          value={project.status}
                          disabled={statusBusy}
                          onChange={(event) => updateProjectStatus(project, event.target.value as ProjectStatus)}
                          className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-1.5 text-xs text-white/70 outline-none focus:border-electric/60"
                        >
                          {PROJECT_STATUSES.map((status) => (
                            <option key={status.value} value={status.value}>{status.label}</option>
                          ))}
                        </select>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            disabled={busySign !== null}
                            onClick={() => reminder("update", { clientId: project.clientId, projectId: project.id }, updateSign)}
                            className={`${btnGhost} !px-3 !py-1.5 !text-xs`}
                          >
                            {busySign === updateSign ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <BellRing className="h-3.5 w-3.5" aria-hidden="true" />}
                            Draft update
                          </button>
                          {canReview ? (
                            <button
                              type="button"
                              disabled={busySign !== null}
                              onClick={() => reminder("review", { clientId: project.clientId, projectId: project.id }, reviewSign)}
                              className={`${btnGhost} !px-3 !py-1.5 !text-xs`}
                            >
                              {busySign === reviewSign ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <Users className="h-3.5 w-3.5" aria-hidden="true" />}
                              Request feedback
                            </button>
                          ) : null}
                        </div>
                      </div>
                      <p className="mt-2 text-[11px] text-white/30">Stage: {statusLabel(project.status)}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card className="p-5">
            <div className="mb-4 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="h-4 w-4 text-violet" aria-hidden="true" />
                <h2 className="font-display text-lg font-medium tracking-[-0.02em]">Invoices and payments</h2>
              </div>
              <span className="text-xs text-white/30">{db.invoices.length} total</span>
            </div>
            {db.invoices.length === 0 ? (
              <EmptyState title="No invoices yet" text="Create an invoice above with an amount and due date." />
            ) : (
              <ul className="space-y-2.5">
                {db.invoices.map((invoice) => {
                  const info = invoice.status === "paid" ? { label: "Paid", tone: "green" as const } : deadlineInfo(invoice.dueDate);
                  const remindSign = `${invoice.id}-remind`;
                  return (
                    <li key={invoice.id} className="rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                      <div className="flex flex-wrap items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-white/90">{invoice.number} · {formatMoney(invoice.amount, invoice.currency)}</p>
                          <p className="mt-0.5 text-xs text-white/40">{clientLabel(invoice.clientId)}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <Badge tone={invoice.status === "paid" ? "green" : info.tone}>{invoice.status === "paid" ? "Paid" : info.label}</Badge>
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-white/45">
                          {invoice.dueDate ? <span>Due {formatDate(invoice.dueDate)}</span> : <span>No due date</span>}
                          {invoice.paymentLink ? (
                            <a href={invoice.paymentLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sky/80 underline decoration-sky/20 underline-offset-2 hover:text-sky">
                              Payment link <ExternalLink className="h-3 w-3" aria-hidden="true" />
                            </a>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {invoice.status === "unpaid" ? (
                            <button
                              type="button"
                              disabled={busySign !== null}
                              onClick={() => reminder("payment", { clientId: invoice.clientId, invoiceId: invoice.id }, remindSign)}
                              className={`${btnGhost} !px-3 !py-1.5 !text-xs`}
                            >
                              {busySign === remindSign ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : <BellRing className="h-3.5 w-3.5" aria-hidden="true" />}
                              Payment reminder
                            </button>
                          ) : null}
                          <button
                            type="button"
                            disabled={busySign === `${invoice.id}-status`}
                            onClick={() => markInvoice(invoice, invoice.status === "paid" ? "unpaid" : "paid")}
                            className={`${invoice.status === "paid" ? btnGhost : btnPrimary} !px-3 !py-1.5 !text-xs`}
                          >
                            {busySign === `${invoice.id}-status` ? <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" /> : null}
                            {invoice.status === "paid" ? "Mark unpaid" : "Mark paid"}
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>
      </div>

      <div className="mt-5">
        <Notice tone="blue">
          To let the Client Manager create reminders automatically for due invoices and near deadlines, open{" "}
          <Link href="/settings" className="underline decoration-white/25 underline-offset-2 hover:text-white">Settings</Link>{" "}
          and turn on its schedule. Automatic runs still create drafts for your approval. A payment service is not connected; paste your own payment link or mark invoices paid by hand.
        </Notice>
      </div>
    </div>
  );
}

function MiniStat({
  icon,
  label,
  value,
  hint,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  hint: string;
}) {
  return (
    <div className="rounded-2xl border border-white/[0.08] bg-white/[0.025] p-4">
      <div className="flex items-center justify-between">
        <span className="grid h-9 w-9 place-items-center rounded-xl border border-white/[0.08] bg-white/[0.04]">{icon}</span>
        <span className="font-display text-2xl font-semibold tracking-[-0.04em]">{value}</span>
      </div>
      <p className="mt-2.5 text-xs font-medium text-white/60">{label}</p>
      <p className="mt-0.5 text-[11px] text-white/30">{hint}</p>
    </div>
  );
}
