import Shell from "@/components/Shell";
import ClientsClient from "@/components/ClientsClient";
import { requirePageAuth } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { runtimeFlags } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Client Manager" };

export default async function ClientsPage() {
  await requirePageAuth();
  const [db, flags] = await Promise.all([readDb(), Promise.resolve(runtimeFlags())]);
  return (
    <Shell flags={flags}>
      <ClientsClient initialDb={db} />
    </Shell>
  );
}
