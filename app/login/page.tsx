import { redirect } from "next/navigation";
import { AuthForm } from "@/components/auth-form";
import { Brand } from "@/components/brand";
import { config, serverClient } from "@/lib/supabase";

export const metadata = { title: "Sign in" };

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string; notice?: string }> }) {
  const { error, notice } = await searchParams;
  const configured = Boolean(config());
  if (configured && !error) {
    const db = await serverClient();
    const { data } = await db.auth.getClaims();
    if (data?.claims.sub) redirect("/dashboard");
  }
  return <main className="auth-shell"><section className="panel auth-card">
    <Brand />
    {error && <p role="alert" className="error">{error === "confirmation" ? "This confirmation link could not be verified." : "Google sign-in could not be completed."}</p>}
    {notice === "confirmation_signin" && <p role="status" className="notice">Sign in with the email and password you registered with.</p>}
    {configured ? <AuthForm /> : <><h1>Connect your journal</h1><p className="muted">Set the Supabase URL and anon key in the deployment environment or in .env.local to enable sign-in.</p></>}
  </section></main>;
}
