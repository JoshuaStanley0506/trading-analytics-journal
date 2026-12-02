import { z } from "zod";
import Decimal from "decimal.js";

export const assetClasses = ["Stock", "ETF", "Option", "Future", "Forex", "Crypto", "Other"] as const;
const amount = z.string().trim().regex(/^\d{1,12}(\.\d{1,8})?$/, "Enter up to 12 whole and 8 decimal digits");
const positive = amount.refine((value) => /[1-9]/.test(value), "Enter a value greater than zero");
const journalDate = z.iso.date().refine((value) => !value.startsWith("0000-"), "Enter a year from 0001 to 9999");
const databaseText = z.string().refine((value) => value.isWellFormed() && !value.includes("\u0000"), "Use valid Unicode text without null characters");

const strategyTag = z.string().trim().min(1).max(40).regex(/^[^\u0000-\u001f\u007f]+$/, "Use one line per tag").pipe(databaseText);

export const tradeSchema = z.strictObject({
  symbol: z.string().trim().toUpperCase().regex(/^[A-Z0-9^][A-Z0-9./:_^-]{0,23}$/, "Enter a valid ticker"),
  asset_class: z.enum(assetClasses),
  side: z.enum(["Long", "Short"]),
  entry_price: positive,
  exit_price: amount,
  quantity: positive,
  multiplier: positive.default("1"),
  fees: amount.default("0"),
  stop_price: amount.nullable().default(null),
  entry_date: journalDate,
  exit_date: journalDate,
  strategy_tags: z.array(strategyTag).max(8).transform((tags) => [...new Set(tags)]),
  notes: z.string().trim().max(4000).pipe(databaseText),
}).superRefine((trade, context) => {
  if (trade.entry_date > trade.exit_date) context.addIssue({ code: "custom", path: ["exit_date"], message: "Exit date must be on or after entry date" });
  if (trade.stop_price !== null && /^\d+(\.\d+)?$/.test(trade.stop_price) && /^\d+(\.\d+)?$/.test(trade.entry_price)) {
    const stop = new Decimal(trade.stop_price);
    if (trade.side === "Long" ? stop.gte(trade.entry_price) : stop.lte(trade.entry_price)) {
      context.addIssue({ code: "custom", path: ["stop_price"], message: "Place the stop below entry for longs and above entry for shorts" });
    }
  }
});

export type TradeInput = z.infer<typeof tradeSchema>;
export type Trade = TradeInput & { id: string };
export const profileSchema = z.strictObject({ display_name: z.string().trim().max(80).pipe(databaseText) });
export const filterSchema = z.object({
  symbol: z.string().trim().toUpperCase().regex(/^[A-Z0-9./:_^-]{1,24}$/).optional(),
  from: journalDate.optional(),
  to: journalDate.optional(),
  strategy: strategyTag.optional(),
}).refine((filter) => !filter.from || !filter.to || filter.from <= filter.to, "Start date must be on or before end date");
export type TradeFilters = z.infer<typeof filterSchema>;
