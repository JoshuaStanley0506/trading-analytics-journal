import { createHash } from "node:crypto";
import Decimal from "decimal.js";
import { parse } from "csv-parse/sync";
import { csvMaxTrades } from "./csv-limits";
import { tradeSchema } from "./trade";

const aliases = {
  symbol: ["symbol", "ticker", "instrument", "underlying", "contract"],
  asset_class: ["assetclass", "assetcategory", "securitytype", "product"],
  side: ["side", "direction", "buysell", "action"],
  entry_price: ["entryprice", "openprice", "openingprice", "avgentryprice", "averageopenprice"],
  exit_price: ["exitprice", "closeprice", "closingprice", "avgexitprice", "averagecloseprice"],
  quantity: ["quantity", "qty", "positionsize", "shares", "contracts"],
  multiplier: ["multiplier", "contractmultiplier"],
  fees: ["fees", "commission", "commissions", "totalfees"],
  stop_price: ["stopprice", "initialstop", "stoploss"],
  entry_date: ["entrydate", "opendate", "openingdate", "entrytime"],
  exit_date: ["exitdate", "closedate", "closingdate", "exittime"],
  strategy_tags: ["strategytags", "strategy", "tags"],
  notes: ["notes", "comment", "description"],
  currency: ["currency", "currencyprimary"],
};
const required = ["symbol", "side", "entry_price", "exit_price", "quantity", "entry_date", "exit_date"] as const;
const classes: Record<string, string> = {
  stock: "Stock", stocks: "Stock", equity: "Stock", equities: "Stock", stk: "Stock",
  etf: "ETF", option: "Option", options: "Option", opt: "Option", future: "Future", futures: "Future",
  fut: "Future", forex: "Forex", fx: "Forex", cash: "Forex", crypto: "Crypto", other: "Other",
};

function date(value: string) {
  const iso = /^(\d{4}-\d{2}-\d{2})(?:[T ].+)?$/.exec(value);
  const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})(?: .+)?$/.exec(value);
  if (iso) return iso[1];
  if (us) return `${us[3]}-${us[1].padStart(2, "0")}-${us[2].padStart(2, "0")}`;
  return value;
}

function number(value: string, absolute = false) {
  let normalized = value.replace(/^\$/, "");
  if (/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(normalized)) normalized = normalized.replaceAll(",", "");
  if (absolute) normalized = normalized.replace(/^-/, "");
  if (normalized.startsWith(".")) normalized = `0${normalized}`;
  return normalized;
}

function decodeCsv(bytes: Uint8Array) {
  const [first, second, third] = bytes.subarray(0, 3);
  if (first === 0xff && second === 0xfe) return new TextDecoder("utf-16le", { fatal: true }).decode(bytes);
  if (first === 0xfe && second === 0xff) return new TextDecoder("utf-16be", { fatal: true }).decode(bytes);

  const utf8 = new TextDecoder("utf-8", { fatal: true });
  if (first === 0xef && second === 0xbb && third === 0xbf) return utf8.decode(bytes);
  try { return utf8.decode(bytes); }
  catch { return new TextDecoder("windows-1252").decode(bytes); }
}

export function parseTradeCsv(input: string | Uint8Array) {
  let rows: string[][];
  try {
    const csv = typeof input === "string" ? input : decodeCsv(input);
    if (csv.includes("\u0000")) throw new Error("Unexpected null character");
    rows = parse(csv, { bom: true, skip_empty_lines: true, trim: true, max_record_size: 16000 });
  } catch {
    throw new Error("Invalid CSV. Save as a comma-delimited .csv file and check that every row has the same number of columns.");
  }
  if (!rows.length || rows.length === 1) throw new Error("The CSV needs a header and at least one trade.");
  if (rows.length - 1 > csvMaxTrades) throw new Error(`Import up to ${csvMaxTrades} trades per file.`);
  const header = rows[0].map((head) => head.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const indexes = Object.fromEntries(Object.entries(aliases).map(([key, values]) => {
    const matches = header.flatMap((name, index) => values.includes(name) ? [index] : []);
    if (matches.length > 1) throw new Error(`More than one column matches ${key}.`);
    return [key, matches[0] ?? -1];
  }));
  for (const name of required) {
    if (indexes[name] < 0) throw new Error(`Missing ${name} column. Use the closed-trade CSV template.`);
  }
  const counts = new Map<string, number>();
  return rows.slice(1).map((row, index) => {
    const get = (name: keyof typeof aliases) => row[indexes[name]]?.trim() ?? "";
    const fail = (message: string): never => { throw new Error(`Trade row ${index + 1}: ${message}`); };
    if (get("currency") && get("currency").toUpperCase() !== "USD") fail("Convert values to USD before import.");
    const direction = get("side").toLowerCase();
    const side = /^(buy|b|long)$/.test(direction) ? "Long" : /^(sell|s|short)$/.test(direction) ? "Short" : direction;
    const asset = get("asset_class").toLowerCase();
    const result = tradeSchema.safeParse({
      symbol: get("symbol"), asset_class: asset ? classes[asset] ?? asset : "Stock", side,
      entry_price: number(get("entry_price")), exit_price: number(get("exit_price")),
      quantity: number(get("quantity"), true), multiplier: number(get("multiplier") || "1"),
      fees: number(get("fees") || "0", true), stop_price: get("stop_price") ? number(get("stop_price")) : null,
      entry_date: date(get("entry_date")), exit_date: date(get("exit_date")),
      strategy_tags: get("strategy_tags").split(/[|;]/).map((tag) => tag.trim()).filter(Boolean),
      notes: get("notes"),
    });
    if (!result.success) return fail(result.error.issues[0].message + ` (${result.error.issues[0].path.join(".") || "trade"})`);
    const trade = result.data;
    const digest = createHash("sha256").update(JSON.stringify([
      trade.symbol, trade.asset_class, trade.side, trade.entry_date, trade.exit_date,
      ...[trade.entry_price, trade.exit_price, trade.quantity, trade.multiplier, trade.fees, trade.stop_price].map((value) => value === null ? null : new Decimal(value).toFixed()),
      [...trade.strategy_tags].sort(), trade.notes,
    ])).digest("hex");
    const occurrence = (counts.get(digest) ?? 0) + 1;
    counts.set(digest, occurrence);
    return { ...trade, source_key: `csv:${digest}:${occurrence}` };
  });
}
