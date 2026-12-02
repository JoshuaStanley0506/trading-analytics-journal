import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Trade, TradeInput } from "./trade";

type Table<Row, Insert, Update> = { Row: Row; Insert: Insert; Update: Update; Relationships: [] };
type Profile = { id: string; display_name: string; created_at: string };
type Strategy = { user_id: string; name: string; created_at: string };
export type TradeInsert = TradeInput & { user_id: string; source_key?: string };
type Database = {
  public: {
    Tables: {
      profiles: Table<Profile, Pick<Profile, "id">, Pick<Profile, "display_name">>;
      strategies: Table<Strategy, Pick<Strategy, "user_id" | "name">, never>;
      trades: Table<TradeInsert & { id: string; created_at: string }, TradeInsert, TradeInput>;
    };
    Views: { journal_trades: { Row: Trade & { user_id: string }; Relationships: [] } };
    Functions: Record<never, never>;
    Enums: Record<never, never>;
    CompositeTypes: Record<never, never>;
  };
};

export function config() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  return url && key ? { url, key } : null;
}

export async function serverClient() {
  const settings = config();
  if (!settings) throw new Error("Supabase environment variables are missing");
  const jar = await cookies();
  return createServerClient<Database>(settings.url, settings.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        for (const { name, value, options } of values) {
          try { jar.set(name, value, options); }
          catch { /* Proxy refreshes cookies before rendering Server Components. */ }
        }
      },
    },
  });
}

export type Client = Awaited<ReturnType<typeof serverClient>>;
