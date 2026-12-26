import type { RuntimeFlags } from "./types";

export function aiConfigured(): boolean {
  return Boolean(process.env.AI_API_KEY && process.env.AI_BASE_URL && process.env.AI_MODEL);
}

export function emailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY && process.env.EMAIL_FROM);
}

export function runtimeFlags(): RuntimeFlags {
  return {
    ai: aiConfigured(),
    email: emailConfigured(),
    scheduler: Boolean(process.env.CRON_SECRET),
    storage: process.env.HUB_DATA_DIR ? "Custom data folder" : "Local file (.data/hub.json)",
  };
}

/**
 * Calls any OpenAI-compatible chat completions endpoint.
 * Returns null when AI is not configured or the call fails. Callers must use
 * a clearly labelled template fallback and never pretend an AI call happened.
 */
export async function aiText(system: string, prompt: string, maxTokens = 700): Promise<string | null> {
  if (!aiConfigured()) return null;
  try {
    const base = (process.env.AI_BASE_URL || "").replace(/\/+$/, "");
    const res = await fetch(`${base}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.AI_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: process.env.AI_MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: prompt },
        ],
        temperature: 0.6,
        max_tokens: maxTokens,
      }),
      signal: AbortSignal.timeout(30_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { choices?: { message?: { content?: string } }[] };
    const text = data.choices?.[0]?.message?.content?.trim();
    return text || null;
  } catch {
    return null;
  }
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  if (!emailConfigured()) return { ok: false, error: "Email is not connected. Set RESEND_API_KEY and EMAIL_FROM first." };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
      signal: AbortSignal.timeout(20_000),
    });
    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return { ok: false, error: `Email service rejected the message (${res.status}). ${body.slice(0, 180)}` };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Email service did not respond. Try again or send from your email app." };
  }
}
