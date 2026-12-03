import { ApiError, readBytes, withUser } from "@/lib/api";
import { parseTradeCsv } from "@/lib/csv";
import { csvMaxBytes } from "@/lib/csv-limits";

export function POST(request: Request) {
  return withUser(request, async (db, user) => {
    const csv = await readBytes(request, csvMaxBytes);
    let trades: ReturnType<typeof parseTradeCsv>;
    try { trades = parseTradeCsv(csv); }
    catch (error) { throw new ApiError(400, error instanceof Error ? error.message : "Invalid CSV."); }
    const { count, error } = await db.from("trades").upsert(
      trades.map((trade) => ({ ...trade, user_id: user })),
      { onConflict: "user_id,source_key", ignoreDuplicates: true, count: "exact" },
    );
    if (error) throw error;
    return Response.json({ imported: count ?? 0, skipped: trades.length - (count ?? 0) });
  });
}
