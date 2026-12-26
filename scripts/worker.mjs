#!/usr/bin/env node
/**
 * Simple 24/7 helper for the Agent Hub.
 *
 * It calls the hub's /api/cron endpoint on a loop. Keep the hub app running
 * on an always-on server, then run this worker next to it (or use any cron
 * service to call the same endpoint).
 *
 * Usage:
 *   CRON_URL=http://127.0.0.1:3000/api/cron CRON_SECRET=your-secret npm run worker
 */

const url = process.env.CRON_URL || "http://127.0.0.1:3000/api/cron";
const secret = process.env.CRON_SECRET || "";
const everySeconds = Math.max(60, Number(process.env.WORKER_INTERVAL_SECONDS) || 300);

if (!secret) {
  console.error("Set CRON_SECRET before starting the worker.");
  process.exit(1);
}

async function tick() {
  const started = new Date().toISOString();
  try {
    const res = await fetch(url, {
      method: "POST",
      headers: { Authorization: `Bearer ${secret}` },
      signal: AbortSignal.timeout(120_000),
    });
    const body = await res.text();
    console.log(`[${started}] ${res.status} ${body.slice(0, 600)}`);
  } catch (error) {
    console.error(`[${started}] worker error: ${error instanceof Error ? error.message : String(error)}`);
  }
}

console.log(`Agent Hub worker started. Calling ${url} every ${everySeconds}s.`);
await tick();
setInterval(tick, everySeconds * 1000);
