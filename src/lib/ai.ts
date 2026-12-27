
import type { RuntimeFlags } from "./types";

export function aiConfigured(): boolean {
  return Boolean(
    process.env.AI_API_KEY?.trim() &&
    process.env.AI_BASE_URL?.trim() &&
    process.env.AI_MODEL?.trim()
  );
}

export function emailConfigured(): boolean {
  return Boolean(
    process.env.RESEND_API_KEY?.trim() &&
    process.env.EMAIL_FROM?.trim()
  );
}

export function supabaseConfigured(): boolean {
  return Boolean(
    process.env.SUPABASE_URL?.trim() &&
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

export function runtimeFlags(): RuntimeFlags {
  return {
    ai: aiConfigured(),
    email: emailConfigured(),
    scheduler: Boolean(process.env.CRON_SECRET?.trim()),
    storage: supabaseConfigured()
      ? "Supabase (pratech_agent_hub_state)"
      : "Missing SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY",
  };
}

/**
 * Calls an OpenAI-compatible chat completions endpoint.
 * Returns null when AI is not configured or the call fails.
 * Callers must use a clearly labelled template fallback.
 */
export async function aiText(
  system: string,
  prompt: string,
  maxTokens = 700
): Promise<string | null> {
  const apiKey = process.env.AI_API_KEY?.trim();
  const baseUrl = process.env.AI_BASE_URL?.trim().replace(/\/+$/, "");
  const model = process.env.AI_MODEL?.trim();

  if (!apiKey || !baseUrl || !model) return null;

  try {
    const res = await fetch(`${baseUrl}/chat/completions`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model,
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

    const data = (await res.json()) as {
      choices?: { message?: { content?: string } }[];
    };

    const responseText = data.choices?.[0]?.message?.content?.trim();
    return responseText || null;
  } catch {
    return null;
  }
}

export async function sendEmail(input: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const emailFrom = process.env.EMAIL_FROM?.trim();

  if (!apiKey || !emailFrom) {
    return {
      ok: false,
      error: "Email is not connected. Set RESEND_API_KEY and EMAIL_FROM first.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: emailFrom,
        to: [input.to],
        subject: input.subject,
        text: input.text,
      }),
      signal: AbortSignal.timeout(20_000),
    });

    if (!res.ok) {
      const body = await res.text().catch(() => "");
      return {
        ok: false,
        error: `Email service rejected the message (${res.status}). ${body.slice(0, 180)}`,
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      error: "Email service did not respond. Try again or send from your email app.",
    };
  }
}
