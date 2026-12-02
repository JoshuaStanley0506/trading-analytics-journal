import type { TradeInput } from "./trade";

const examples = [
  ["SPY", "Breakout", 8, 4], ["NVDA", "Pullback", -4, 7], ["QQQ", "Breakout", 12, 5],
  ["BTC-USD", "Trend", 6, 9], ["MSFT", "Pullback", 3, 4], ["NVDA", "Trend", -8, 5],
  ["SPY", "Breakout", 13, 4], ["AAPL", "Pullback", -3, 6], ["QQQ", "Breakout", 9, 4],
  ["MSFT", "Trend", 16, 8], ["SPY", "Pullback", -6, 4], ["BTC-USD", "Trend", 11, 7],
  ["NVDA", "Breakout", -2, 5], ["AAPL", "Pullback", 6, 3], ["SPY", "Trend", 10, 6],
  ["QQQ", "Trend", -5, 5], ["MSFT", "Breakout", 15, 5], ["AAPL", "Pullback", 8, 4],
] as const;

export function sampleTrades(now = new Date()): (TradeInput & { source_key: string })[] {
  return examples.map(([symbol, strategy, move, risk], index) => {
    const short = index % 4 === 1;
    const entry = 100 + index * 3;
    const exit = new Date(now.getTime() - Math.round((examples.length - 1 - index) * 3.4) * 86400000);
    const start = new Date(exit.getTime() - 86400000);
    return {
      source_key: `demo:v1:${index + 1}`, symbol,
      asset_class: symbol === "BTC-USD" ? "Crypto" : ["SPY", "QQQ"].includes(symbol) ? "ETF" : "Stock",
      side: short ? "Short" : "Long", entry_price: String(entry), exit_price: String(entry + (short ? -move : move)),
      quantity: String(12 + (index % 6) * 5), multiplier: "1", fees: "2.5",
      stop_price: String(entry + (short ? risk : -risk)), entry_date: start.toISOString().slice(0, 10),
      exit_date: exit.toISOString().slice(0, 10), strategy_tags: [strategy], notes: "Sample trade",
    };
  });
}
