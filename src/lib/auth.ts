import crypto from "crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

export const COOKIE_NAME = "pratech_hub_session";
const SESSION_DAYS = 7;

function configuredPassword(): string | null {
  if (process.env.HUB_PASSWORD) return process.env.HUB_PASSWORD;
  if (process.env.NODE_ENV === "production") return null;
  return "pratech-hub-local";
}

function signingSecret(): string {
  return process.env.HUB_SESSION_SECRET || process.env.HUB_PASSWORD || "pratech-hub-local-session-secret";
}

function sign(value: string): string {
  return crypto.createHmac("sha256", signingSecret()).update(value).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

export function checkPassword(input: unknown): "ok" | "wrong" | "unconfigured" {
  const expected = configuredPassword();
  if (!expected) return "unconfigured";
  if (typeof input !== "string" || input.length === 0) return "wrong";
  return safeEqual(input, expected) ? "ok" : "wrong";
}

export function createSessionToken(): string {
  const expires = Date.now() + SESSION_DAYS * 86_400_000;
  const payload = String(expires);
  return `${payload}.${sign(payload)}`;
}

export function verifySessionToken(token: string | undefined): boolean {
  if (!token) return false;
  const dot = token.indexOf(".");
  if (dot <= 0) return false;
  const payload = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expires = Number(payload);
  if (!Number.isFinite(expires) || expires < Date.now()) return false;
  return safeEqual(signature, sign(payload));
}

export async function isAuthed(): Promise<boolean> {
  const store = await cookies();
  return verifySessionToken(store.get(COOKIE_NAME)?.value);
}

export async function requirePageAuth(): Promise<void> {
  if (!(await isAuthed())) redirect("/login");
}

export const SESSION_MAX_AGE = SESSION_DAYS * 86_400;
