import type { DB, RuntimeFlags } from "./types";

export type ActionResponse = {
  ok?: boolean;
  message?: string;
  error?: string;
  [key: string]: unknown;
};

export async function callAction<T extends ActionResponse = ActionResponse>(
  body: Record<string, unknown>,
  signal?: AbortSignal,
): Promise<T> {
  const res = await fetch("/api/actions", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const data = (await res.json().catch(() => ({}))) as T;
  if (!res.ok || data.error) {
    throw new Error(data.error || `Request failed (${res.status}).`);
  }
  return data;
}

export async function fetchState(): Promise<{ db: DB; flags: RuntimeFlags }> {
  const res = await fetch("/api/state", { cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as {
    db?: DB;
    flags?: RuntimeFlags;
    error?: string;
  };
  if (!res.ok || !data.db || !data.flags) {
    throw new Error(data.error || "Could not refresh hub data.");
  }
  return { db: data.db, flags: data.flags };
}
