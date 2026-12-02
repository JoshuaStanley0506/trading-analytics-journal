import { readJson, withUser } from "@/lib/api";
import { analytics } from "@/lib/analytics";
import { listTrades } from "@/lib/journal";
import { filterSchema, tradeSchema } from "@/lib/trade";

export function GET(request: Request) {
  return withUser(request, async (db, user) => {
    const filters = filterSchema.parse(Object.fromEntries(new URL(request.url).searchParams));
    const trades = await listTrades(db, user, filters);
    return Response.json({ trades, analytics: analytics(trades) });
  });
}

export function POST(request: Request) {
  return withUser(request, async (db, user) => {
    const trade = tradeSchema.parse(await readJson(request));
    const { data, error } = await db.from("trades").insert({ ...trade, user_id: user }).select("id").single();
    if (error) throw error;
    return Response.json(data, { status: 201 });
  });
}
