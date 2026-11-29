import { redirect } from "next/navigation";
import { getPageUser, roleHome } from "@/lib/session";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sign in — SecondMission" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ mode?: string; role?: string }> }) {
  // Someone who is already signed in goes straight to their own workspace.
  const user = await getPageUser();
  if (user) redirect(roleHome(user.role));
  const { mode, role } = await searchParams;
  return (
    <LoginForm
      initialMode={mode === "register" ? "register" : "login"}
      initialRole={role === "employer" || role === "family" ? role : "veteran"}
    />
  );
}
