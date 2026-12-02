import Decimal from "decimal.js";
import type { Trade } from "./trade";

const Money = Decimal.clone({ precision: 90, rounding: Decimal.ROUND_HALF_UP });
const zero = () => new Money(0);

export function tradePnl(trade: Trade) {
  const change = new Money(trade.exit_price).minus(trade.entry_price);
  return change.times(trade.side === "Long" ? 1 : -1).times(trade.quantity).times(trade.multiplier).minus(trade.fees);
}

export function analytics(trades: Trade[]) {
  let net = zero();
  let peak = zero();
  let drawdown = zero();
  let grossWins = zero();
  let grossLosses = zero();
  let sumR = zero();
  let rCount = 0;
  let wins = 0;
  let losses = 0;
  const daily = new Map<string, Decimal>();
  const monthly = new Map<string, Decimal>();
  const strategies = new Map<string, { wins: number; losses: number; flat: number }>();
  const tickers = new Map<string, { wins: number; losses: number; flat: number }>();
  const ordered = [...trades].sort((a, b) => a.exit_date.localeCompare(b.exit_date) || a.id.localeCompare(b.id));
  for (const trade of ordered) {
    const pnl = tradePnl(trade);
    const day = trade.exit_date;
    const month = day.slice(0, 7);
    daily.set(day, (daily.get(day) ?? zero()).plus(pnl));
    monthly.set(month, (monthly.get(month) ?? zero()).plus(pnl));
    if (pnl.gt(0)) { wins++; grossWins = grossWins.plus(pnl); }
    if (pnl.lt(0)) { losses++; grossLosses = grossLosses.minus(pnl); }
    if (trade.stop_price !== null) {
      const risk = new Money(trade.entry_price).minus(trade.stop_price).abs().times(trade.quantity).times(trade.multiplier);
      if (risk.gt(0)) { sumR = sumR.plus(pnl.div(risk)); rCount++; }
    }
    const outcome = pnl.gt(0) ? "wins" : pnl.lt(0) ? "losses" : "flat";
    for (const [map, names] of [[tickers, [trade.symbol]], [strategies, trade.strategy_tags.length ? trade.strategy_tags : [""]]] as const) {
      for (const name of names) {
        const counts = map.get(name) ?? { wins: 0, losses: 0, flat: 0 };
        counts[outcome]++;
        map.set(name, counts);
      }
    }
  }
  const equity = Array.from(daily, ([date, pnl]) => {
    net = net.plus(pnl);
    peak = Money.max(peak, net);
    drawdown = Money.max(drawdown, peak.minus(net));
    return { date, value: net.toFixed(2) };
  });
  const series = (map: Map<string, Decimal>) => Array.from(map, ([date, value]) => ({
    date, value: value.toFixed(2), direction: value.comparedTo(0),
  }));
  const groups = (map: typeof tickers) => Array.from(map, ([name, counts]) => ({ name, ...counts }))
    .sort((a, b) => (b.wins + b.losses + b.flat) - (a.wins + a.losses + a.flat) || a.name.localeCompare(b.name));
  return {
    metrics: {
      net: net.toFixed(2), trades: trades.length, wins, losses, flat: trades.length - wins - losses,
      winRate: trades.length ? new Money(wins).times(100).div(trades.length).toFixed(1) : null,
      profitFactor: grossLosses.gt(0) ? grossWins.div(grossLosses).toFixed(2) : grossWins.gt(0) ? "∞" : null,
      averageR: rCount ? sumR.div(rCount).toFixed(2) : null,
      rCount, drawdown: drawdown.toFixed(2),
    },
    equity, daily: series(daily), monthly: series(monthly), strategies: groups(strategies), tickers: groups(tickers),
  };
}

export type Analytics = ReturnType<typeof analytics>;
