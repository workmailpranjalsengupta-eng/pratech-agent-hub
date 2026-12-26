import Shell from "@/components/Shell";
import ApprovalsClient from "@/components/ApprovalsClient";
import { requirePageAuth } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { runtimeFlags } from "@/lib/ai";

export const dynamic = "force-dynamic";
export const metadata = { title: "Approvals" };

export default async function ApprovalsPage() {
  await requirePageAuth();
  const [db, flags] = await Promise.all([readDb(), Promise.resolve(runtimeFlags())]);
  return (
    <Shell flags={flags}>
      <ApprovalsClient initialDb={db} initialFlags={flags} />
    </Shell>
  );
}
