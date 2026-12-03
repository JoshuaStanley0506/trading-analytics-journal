import test from "node:test";
import assert from "node:assert/strict";
import { analytics, tradePnl } from "../lib/analytics";
import { tradeSchema, type Trade } from "../lib/trade";
import { parseTradeCsv } from "../lib/csv";
import { usd } from "../lib/display";
import { sampleTrades } from "../lib/sample";

const trade: Trade = {
  id: "1", symbol: "SPY", asset_class: "ETF", side: "Long", entry_price: "100",
  exit_price: "102", quantity: "10", multiplier: "1", fees: "1", stop_price: "99",
  entry_date: "2026-11-01", exit_date: "2026-11-02", notes: "", strategy_tags: ["Breakout"],
};

test("calculates long/short, multipliers, fractional amounts and fees exactly", () => {
  assert.equal(tradePnl(trade).toFixed(), "19");
  assert.equal(tradePnl({ ...trade, side: "Short", multiplier: "100", exit_price: "98" }).toFixed(), "1999");
  assert.equal(tradePnl({ ...trade, entry_price: "0.1", exit_price: "0.3", quantity: "0.2", fees: "0.03" }).toFixed(), "0.01");
  assert.equal(tradePnl({ ...trade, entry_price: "999999999999.12345677", exit_price: "999999999999.12345678", quantity: "999999999999.00000000", fees: "0" }).toFixed(), "9999.99999999");
  assert.equal(usd("10000000000000000000.01"), "$10,000,000,000,000,000,000.01");
});

test("uses daily closes for drawdown and distinguishes breakeven and unmeasured R", () => {
  const result = analytics([
    trade,
    { ...trade, id: "2", exit_date: "2026-11-03", exit_price: "95", stop_price: null },
    { ...trade, id: "3", exit_date: "2026-11-03", exit_price: "102", stop_price: null },
    { ...trade, id: "4", exit_date: "2026-11-04", exit_price: "100.1", stop_price: null },
  ]);
  assert.deepEqual(result.metrics, {
    net: "-13.00", trades: 4, wins: 2, losses: 1, flat: 1, winRate: "50.0",
    profitFactor: "0.75", averageR: "1.90", rCount: 1, drawdown: "32.00",
  });
  assert.equal(result.daily[1].value, "-32.00");
  assert.equal(result.monthly[0].value, "-13.00");
  assert.equal(result.strategies[0].flat, 1);
  assert.equal(analytics([trade]).metrics.profitFactor, "∞");
  assert.equal(analytics([]).metrics.averageR, null);
});

test("rejects invalid dates, stops, precision and unexpected fields", () => {
  const { id, ...input } = trade;
  assert.ok(id);
  for (const invalid of [
    { entry_date: "2026-02-30" }, { entry_date: "0000-01-01" }, { exit_date: "2026-10-01" }, { stop_price: "110" },
    { notes: "note\u0000" }, { strategy_tags: ["\ud800"] },
    { quantity: "0.123456789" }, { quantity: "0" }, { user_id: "x" }, { entry_price: "NaN" },
  ]) assert.equal(tradeSchema.safeParse({ ...input, ...invalid }).success, false);
  for (const { source_key, ...sample } of sampleTrades(new Date("2026-12-02"))) {
    assert.ok(source_key);
    assert.equal(tradeSchema.safeParse(sample).success, true);
  }
});

test("parses common closed-trade headers and keeps repeated identical executions on import", () => {
  const header = "Ticker,Direction,Open Price,Close Price,Qty,Open Date,Close Date,Commission,Notes,Currency";
  const row = 'aapl,S,-100,99,-2,11/01/2026,11/02/2026,-1,"x, y",USD';
  assert.throws(() => parseTradeCsv(`${header}\n${row}`), /entry_price/);
  const valid = row.replace(",-100,", ",100,");
  const [first, second] = parseTradeCsv(`\uFEFF${header}\n${valid}\n${valid}\n`);
  assert.equal(first.side, "Short");
  assert.equal(first.quantity, "2");
  assert.equal(first.fees, "1");
  assert.equal(first.notes, "x, y");
  assert.equal(first.exit_date, "2026-11-02");
  assert.notEqual(first.source_key, second.source_key);
  assert.equal(first.source_key, parseTradeCsv(`${header}\n${valid.replace(",100,", ",100.000,")}`)[0].source_key);
  assert.throws(() => parseTradeCsv(`${header}\n${valid.replace("USD", "EUR")}`), /USD/);
});

const importHeader = "Ticker,Direction,Open Price,Close Price,Qty,Open Date,Close Date,Notes";
const importRow = "SPY,Buy,100,101,2,2026-11-01,2026-11-02,";

test("imports common CSV file encodings without changing notes or duplicate keys", () => {
  const row = `${importHeader}\r\n${importRow}Café €`;
  const utf16 = Buffer.from(row, "utf16le");
  const windows = Buffer.concat([Buffer.from(row.slice(0, -1), "latin1"), Buffer.from([0x80])]);
  const versions = [
    Buffer.from(row),
    Buffer.from(`\uFEFF${row}`),
    Buffer.concat([Buffer.from([0xff, 0xfe]), utf16]),
    Buffer.concat([Buffer.from([0xfe, 0xff]), Buffer.from(utf16).swap16()]),
    windows,
  ];
  const [expected] = parseTradeCsv(row);
  for (const version of versions) assert.deepEqual(parseTradeCsv(version), [expected]);
  assert.throws(() => parseTradeCsv(Buffer.from([0xff, 0xfe, 0x00])), /Invalid CSV/);
  assert.throws(() => parseTradeCsv(Buffer.from(`${row}\u0000`)), /Invalid CSV/);
});

test("accepts exactly 500 trades plus a header and rejects 501 trades", () => {
  const file = [importHeader, ...Array(500).fill(importRow)].join("\n");
  assert.equal(parseTradeCsv(Buffer.from(`${file}\n\n`)).length, 500);
  assert.throws(() => parseTradeCsv(Buffer.from(`${file}\n${importRow}`)), /up to 500 trades/);
});
