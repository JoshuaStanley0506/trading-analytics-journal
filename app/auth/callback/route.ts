import { authOrigin } from "@/lib/origin";
import { config, serverClient } from "@/lib/supabase";

export async function GET(request: Request) {
  const code = new URL(request.url).searchParams.get("code");
  if (code && config()) {
    const db = await serverClient();
    const { error } = await db.auth.exchangeCodeForSession(code);
    if (!error) return Response.redirect(new URL("/dashboard", authOrigin()), 303);
  }
  return Response.redirect(new URL("/login?error=oauth", authOrigin()), 303);
}
