import type { Client } from "./supabase";
import type { Trade, TradeFilters } from "./trade";

export async function listTrades(db: Client, user: string, filter: TradeFilters = {}) {
  const trades: Trade[] = [];
  const pageSize = 500;
  let cursor: string | undefined;
  while (true) {
    let query = db.from("journal_trades").select("id,symbol,asset_class,side,entry_price,exit_price,quantity,multiplier,fees,stop_price,entry_date,exit_date,strategy_tags,notes")
      .eq("user_id", user).order("id").limit(pageSize);
    if (cursor) query = query.gt("id", cursor);
    if (filter.symbol) query = query.ilike("symbol", `%${filter.symbol.replaceAll("_", "\\_")}%`);
    if (filter.from) query = query.gte("exit_date", filter.from);
    if (filter.to) query = query.lte("exit_date", filter.to);
    if (filter.strategy) query = query.contains("strategy_tags", `{${JSON.stringify(filter.strategy)}}`);
    const { data, error } = await query;
    if (error) throw error;
    trades.push(...data);
    if (data.length < pageSize) break;
    cursor = data.at(-1)?.id;
  }
  return trades.sort((a, b) => b.exit_date.localeCompare(a.exit_date) || b.id.localeCompare(a.id));
}
