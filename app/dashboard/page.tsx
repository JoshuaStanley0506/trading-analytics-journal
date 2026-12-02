import { connection } from "next/server";
import { redirect } from "next/navigation";
import { Dashboard } from "@/components/dashboard";
import { analytics } from "@/lib/analytics";
import { listTrades } from "@/lib/journal";
import { config, serverClient } from "@/lib/supabase";
import { filterSchema } from "@/lib/trade";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  await connection();
  if (!config()) redirect("/login");
  const db = await serverClient();
  const { data } = await db.auth.getClaims();
  const user = data?.claims;
  if (!user?.sub) redirect("/login");

  const raw = await searchParams;
  const parsed = filterSchema.safeParse(Object.fromEntries(
    Object.entries(raw).filter(([key, value]) => ["symbol", "from", "to", "strategy"].includes(key) && value !== ""),
  ));
  const filters = parsed.success ? parsed.data : {};
  const [trades, profile, strategies] = await Promise.all([
    listTrades(db, user.sub, filters),
    db.from("profiles").select("display_name").eq("id", user.sub).single(),
    db.from("strategies").select("name").eq("user_id", user.sub).order("name"),
  ]);
  if (profile.error || strategies.error) throw new Error("Could not load journal account");

  return <Dashboard
    trades={trades}
    data={analytics(trades)}
    filters={filters}
    strategies={strategies.data.map(({ name }) => name)}
    displayName={profile.data.display_name}
    email={typeof user.email === "string" ? user.email : ""}
    initialMonth={new Date().toISOString().slice(0, 7)}
    status={raw.notice === "signout_failed" ? "Sign-out failed. Try again." : !parsed.success ? "The date range or filter is invalid." : ""}
  />;
}
