import { NextResponse } from "next/server";
import { COOKIE_NAME, SESSION_MAX_AGE, checkPassword, createSessionToken } from "@/lib/auth";

export async function POST(req: Request) {
  let payload: { password?: unknown } = {};
  try {
    payload = (await req.json()) as { password?: unknown };
  } catch {
    return NextResponse.json({ error: "Send a JSON body with a password." }, { status: 400 });
  }

  const result = checkPassword(payload.password);
  if (result === "unconfigured") {
    return NextResponse.json(
      { error: "Login is not configured. Set HUB_PASSWORD on the server." },
      { status: 503 },
    );
  }
  if (result === "wrong") {
    return NextResponse.json({ error: "Wrong password. Try again." }, { status: 401 });
  }

  const proto = req.headers.get("x-forwarded-proto") || new URL(req.url).protocol.replace(":", "");
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE_NAME, createSessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: proto === "https",
    path: "/",
    maxAge: SESSION_MAX_AGE,
  });
  return res;
}
