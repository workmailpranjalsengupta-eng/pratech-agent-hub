import Shell from "@/components/Shell";
import MarketingClient from "@/components/MarketingClient";
import { requirePageAuth } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { runtimeFlags } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Marketing" };

export default async function MarketingPage() {
  await requirePageAuth();
  const db = await readDb();
  const flags = runtimeFlags();
  return (
    <Shell flags={flags}>
      <MarketingClient initialDb={db} flags={flags} />
    </Shell>
  );
}
