import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { COOKIE_NAME, SESSION_MAX_AGE, createSessionToken } from "@/lib/auth";

export const dynamic = "force-dynamic";

const HANDOFF_MAX_AGE_MS = 15 * 60 * 1000;

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  return crypto.timingSafeEqual(left, right);
}

function requestOrigin(req: NextRequest): string {
  const forwardedHost = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || req.headers.get("host") || req.nextUrl.host;
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const proto = forwardedProto || req.nextUrl.protocol.replace(":", "");
  return `${proto}://${host}`;
}

function loginRedirect(req: NextRequest, reason: string) {
  return NextResponse.redirect(new URL(`/login?handoff=${reason}`, requestOrigin(req)));
}

export async function GET(req: NextRequest) {
  const secret = (process.env.HUB_HANDOFF_SECRET || "").trim();
  if (!secret) return loginRedirect(req, "off");

  const token = req.nextUrl.searchParams.get("token") || "";
  const dot = token.indexOf(".");
  if (dot <= 0 || dot === token.length - 1) return loginRedirect(req, "invalid");

  const expiresRaw = token.slice(0, dot);
  const signature = token.slice(dot + 1);
  const expires = Number(expiresRaw);
  const now = Date.now();
  if (!Number.isFinite(expires) || expires < now || expires > now + HANDOFF_MAX_AGE_MS) {
    return loginRedirect(req, "expired");
  }

  const expected = crypto.createHmac("sha256", secret).update(`agent-hub-handoff:${expiresRaw}`).digest("hex");
  if (!safeEqual(signature, expected)) return loginRedirect(req, "invalid");

  const origin = requestOrigin(req);
  const res = NextResponse.redirect(new URL("/", origin));
  res.cookies.set(COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: origin.startsWith("https://"),
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
