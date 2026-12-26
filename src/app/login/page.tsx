import { redirect } from "next/navigation";
import LoginForm from "@/components/LoginForm";
import { isAuthed } from "@/lib/auth";

export const dynamic = "force-dynamic";

export const metadata = { title: "Sign in" };

export default async function LoginPage() {
  if (await isAuthed()) redirect("/");
  return <LoginForm />;
}
