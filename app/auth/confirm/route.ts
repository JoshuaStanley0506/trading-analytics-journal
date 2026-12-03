import { authOrigin } from "@/lib/origin";
import { config, serverClient } from "@/lib/supabase";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const token_hash = params.get("token_hash");
  const code = params.get("code") ?? "";
  if ((token_hash || code) && config()) {
    const db = await serverClient();
    const { error } = token_hash
      ? await db.auth.verifyOtp({ token_hash, type: "email" })
      : await db.auth.exchangeCodeForSession(code);
    if (!error) return Response.redirect(new URL("/dashboard", authOrigin()), 303);
    if (code && !token_hash && error.code === "pkce_code_verifier_not_found") {
      return Response.redirect(new URL("/login?notice=confirmation_signin", authOrigin()), 303);
    }
  }
  return Response.redirect(new URL("/login?error=confirmation", authOrigin()), 303);
}
