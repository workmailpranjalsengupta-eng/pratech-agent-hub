import Shell from "@/components/Shell";
import SettingsClient from "@/components/SettingsClient";
import { requirePageAuth } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { runtimeFlags } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  await requirePageAuth();
  const [db, flags] = await Promise.all([readDb(), Promise.resolve(runtimeFlags())]);
  return (
    <Shell flags={flags}>
      <SettingsClient initialDb={db} initialFlags={flags} />
    </Shell>
  );
}
