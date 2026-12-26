import Shell from "@/components/Shell";
import DashboardClient from "@/components/DashboardClient";
import { requirePageAuth } from "@/lib/auth";
import { readDb } from "@/lib/db";
import { runtimeFlags } from "@/lib/ai";

export const dynamic = "force-dynamic";

export const metadata = { title: "Control Room" };

export default async function HomePage() {
  await requirePageAuth();
  const [db, flags] = await Promise.all([readDb(), Promise.resolve(runtimeFlags())]);
  return (
    <Shell flags={flags}>
      <DashboardClient initialDb={db} initialFlags={flags} />
    </Shell>
  );
}
