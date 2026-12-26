import { promises as fs } from "fs";
import path from "path";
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

export function dataFilePath(): string {
  const dir = process.env.HUB_DATA_DIR || path.join(process.cwd(), ".data");
  return path.join(dir, "hub.json");
}

function mergeAgents(saved: unknown): AgentConfig[] {
  const base = defaultAgents();
  if (!Array.isArray(saved)) return base;
  return base.map((fallback) => {
    const found = saved.find((item) => item && (item as AgentConfig).key === fallback.key) as AgentConfig | undefined;
    if (!found) return fallback;
    return {
      key: fallback.key,
      enabled: Boolean(found.enabled),
      intervalMinutes: Math.max(15, Number(found.intervalMinutes) || fallback.intervalMinutes),
      lastRunAt: typeof found.lastRunAt === "string" ? found.lastRunAt : undefined,
    };
  });
}

export async function readDb(): Promise<DB> {
  try {
    const raw = await fs.readFile(dataFilePath(), "utf8");
    const parsed = JSON.parse(raw) as Partial<DB>;
    const base = defaultDb();
    return {
      leads: Array.isArray(parsed.leads) ? parsed.leads : [],
      approvals: Array.isArray(parsed.approvals) ? parsed.approvals : [],
      clients: Array.isArray(parsed.clients) ? parsed.clients : [],
      projects: Array.isArray(parsed.projects) ? parsed.projects : [],
      invoices: Array.isArray(parsed.invoices) ? parsed.invoices : [],
      sites: Array.isArray(parsed.sites) ? parsed.sites : [],
      agents: mergeAgents(parsed.agents),
      activity: Array.isArray(parsed.activity) ? parsed.activity : [],
      settings: parsed.settings && typeof parsed.settings === "object" ? parsed.settings : {},
    };
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") return defaultDb();
    throw error;
  }
}

let writeQueue: Promise<unknown> = Promise.resolve();

async function writeDb(db: DB): Promise<void> {
  const file = dataFilePath();
  await fs.mkdir(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  await fs.writeFile(tmp, JSON.stringify(db, null, 2), "utf8");
  await fs.rename(tmp, file);
}

/** Serialized read-modify-write. Keep callbacks short; do not call updateDb inside updateDb. */
export async function updateDb<T>(mutate: (db: DB) => T | Promise<T>): Promise<T> {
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

export function logActivity(db: DB, agent: Activity["agent"], message: string, level: Activity["level"] = "info"): void {
  db.activity.unshift({ id: uid("act"), agent, message, level, createdAt: new Date().toISOString() });
  if (db.activity.length > 80) db.activity.length = 80;
}
