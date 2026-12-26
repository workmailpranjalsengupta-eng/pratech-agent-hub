import { NextResponse } from "next/server";
import { isAuthed } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { runtimeFlags } from "@/lib/ai";

export const dynamic = "force-dynamic";

export async function GET() {
  if (!(await isAuthed())) {
    return NextResponse.json({ error: "Not signed in." }, { status: 401 });
  }
  try {
    const db = await readDb();
    return NextResponse.json({ ok: true, db, flags: runtimeFlags() });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Could not read hub data." },
      { status: 500 },
    );
  }
}
