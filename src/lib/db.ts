
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Activity, AgentConfig, DB } from "./types";
import { uid } from "./format";

function defaultAgents(): AgentConfig[] {
  return [
    { key: "leads", enabled: false, intervalMinutes: 360 },
    { key: "marketing", enabled: false, intervalMinutes: 720 },
    { key: "clients", enabled: false, intervalMinutes: 360 },
    { key: "sites", enabled: false, intervalMinutes: 1440 },
  ];
}

export function defaultDb(): DB {
  return {
    leads: [],
    approvals: [],
    clients: [],
    projects: [],
    invoices: [],
    sites: [],
    agents: defaultAgents(),
    activity: [],
    settings: {},
  };
}

function getSupabase(): SupabaseClient {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !key) {
    throw new Error("Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  }

  return createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });
}

function mergeAgents(saved: unknown): AgentConfig[] {
  const base = defaultAgents();
  if (!Array.isArray(saved)) return base;

  return base.map((fallback) => {
    const found = saved.find(
      (item) => item && (item as AgentConfig).key === fallback.key,
    ) as AgentConfig | undefined;

    if (!found) return fallback;

    return {
      key: fallback.key,
      enabled: Boolean(found.enabled),
      intervalMinutes: Math.max(
        15,
        Number(found.intervalMinutes) || fallback.intervalMinutes,
      ),
      lastRunAt:
        typeof found.lastRunAt === "string" ? found.lastRunAt : undefined,
    };
  });
}

function normalizeDb(saved: Partial<DB>): DB {
  const base = defaultDb();

  return {
    leads: Array.isArray(saved.leads) ? saved.leads : base.leads,
    approvals: Array.isArray(saved.approvals) ? saved.approvals : base.approvals,
    clients: Array.isArray(saved.clients) ? saved.clients : base.clients,
    projects: Array.isArray(saved.projects) ? saved.projects : base.projects,
    invoices: Array.isArray(saved.invoices) ? saved.invoices : base.invoices,
    sites: Array.isArray(saved.sites) ? saved.sites : base.sites,
    agents: mergeAgents(saved.agents),
    activity: Array.isArray(saved.activity) ? saved.activity : base.activity,
    settings:
      saved.settings && typeof saved.settings === "object"
        ? saved.settings
        : base.settings,
  };
}

export async function readDb(): Promise<DB> {
  const supabase = getSupabase();

  const { data, error } = await supabase
    .from("pratech_agent_hub_state")
    .select("data")
    .eq("id", "main")
    .maybeSingle();

  if (error) {
    throw new Error(`Supabase read failed: ${error.message}`);
  }

  if (!data) return defaultDb();

  return normalizeDb(data.data as Partial<DB>);
}

async function writeDb(db: DB): Promise<void> {
  const supabase = getSupabase();

  const { error } = await supabase
    .from("pratech_agent_hub_state")
    .upsert(
      {
        id: "main",
        data: db,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" },
    );

  if (error) {
    throw new Error(`Supabase write failed: ${error.message}`);
  }
}

let writeQueue: Promise<unknown> = Promise.resolve();

/** Serialized read-modify-write within this running server instance. */
export async function updateDb<T>(
  mutate: (db: DB) => T | Promise<T>,
): Promise<T> {
  const run = writeQueue.then(async () => {
    const db = await readDb();
    const result = await mutate(db);
    await writeDb(db);
    return result;
  });

  writeQueue = run.then(
    () => undefined,
    () => undefined,
  );

  return run;
}

export function logActivity(
  db: DB,
  agent: Activity["agent"],
  message: string,
  level: Activity["level"] = "info",
): void {
  db.activity.unshift({
    id: uid("act"),
    agent,
    message,
    level,
    createdAt: new Date().toISOString(),
  });

  if (db.activity.length > 80) {
    db.activity.length = 80;
  }
}
