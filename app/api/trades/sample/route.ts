import { withUser } from "@/lib/api";
import { sampleTrades } from "@/lib/sample";

export function POST(request: Request) {
  return withUser(request, async (db, user) => {
    const { count, error } = await db.from("trades").upsert(
      sampleTrades().map((trade) => ({ ...trade, user_id: user })),
      { onConflict: "user_id,source_key", ignoreDuplicates: true, count: "exact" },
    );
    if (error) throw error;
    return Response.json({ imported: count ?? 0 });
  });
}
