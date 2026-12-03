"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { authOrigin } from "@/lib/origin";
import { config, serverClient } from "@/lib/supabase";

const credentials = z.object({ email: z.email().trim().max(254), password: z.string().min(8).max(72) });

export async function authenticate(previous: string, form: FormData): Promise<string> {
  if (!config()) return "Supabase configuration is missing.";
  const db = await serverClient();
  const mode = form.get("mode");
  if (mode === "google") {
    const { data, error } = await db.auth.signInWithOAuth({
      provider: "google",
      options: {
        redirectTo: `${authOrigin()}/auth/callback`,
        queryParams: { prompt: "consent" },
      },
    });
    if (error || !data.url) return "Google sign-in is unavailable. Try email or try again later.";
    redirect(data.url);
  }

  const parsed = credentials.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return "Enter a valid email and a password of 8 to 72 characters.";
  if (mode === "register") {
    const { data, error } = await db.auth.signUp({
      ...parsed.data,
      options: { emailRedirectTo: `${authOrigin()}/auth/confirm` },
    });
    if (error) return error.code === "weak_password" ? "Choose a stronger password." : "Registration failed. Try again.";
    if (!data.session) return "Check your email for the confirmation link.";
  } else {
    const { error } = await db.auth.signInWithPassword(parsed.data);
    if (error) return "Sign-in failed. Check your credentials and email confirmation.";
  }
  redirect("/dashboard");
}

export async function signOut() {
  const db = await serverClient();
  const { error } = await db.auth.signOut({ scope: "local" });
  if (error && error.code !== "session_not_found") redirect("/dashboard?notice=signout_failed");
  redirect("/login");
}
