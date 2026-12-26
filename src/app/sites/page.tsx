import Shell from "@/components/Shell";
import SitesClient from "@/components/SitesClient";
import { requirePageAuth } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { runtimeFlags } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Site Builder" };

export default async function SitesPage() {
  await requirePageAuth();
  const [db, flags] = await Promise.all([readDb(), Promise.resolve(runtimeFlags())]);
  return (
    <Shell flags={flags}>
      <SitesClient initialDb={db} flags={flags} />
    </Shell>
  );
}
