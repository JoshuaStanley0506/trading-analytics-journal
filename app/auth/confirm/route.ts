import { authOrigin } from "@/lib/origin";
import { config, serverClient } from "@/lib/supabase";

export async function GET(request: Request) {
  const token_hash = new URL(request.url).searchParams.get("token_hash");
  if (token_hash && config()) {
    const db = await serverClient();
    const { error } = await db.auth.verifyOtp({ token_hash, type: "email" });
    if (!error) return Response.redirect(new URL("/dashboard", authOrigin()), 303);
  }
  return Response.redirect(new URL("/login?error=confirmation", authOrigin()), 303);
}
