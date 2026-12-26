import Shell from "@/components/Shell";
import LeadsClient from "@/components/LeadsClient";
import { requirePageAuth } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { runtimeFlags } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Lead Finder" };

export default async function LeadsPage() {
  await requirePageAuth();
  const db = await readDb();
  const flags = runtimeFlags();
  return (
    <Shell flags={flags}>
      <LeadsClient initialDb={db} flags={flags} />
    </Shell>
  );
}
