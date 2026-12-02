"use client";

import { useEffect, useRef, type FormEvent, type ReactNode } from "react";
import { X } from "lucide-react";
import { assetClasses, type Trade, type TradeInput } from "@/lib/trade";

export function Dialog({ title, children, onClose, pending }: {
  title: string; children: ReactNode; onClose: () => void; pending: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { ref.current?.showModal(); }, []);
  return <dialog ref={ref} className="dialog" aria-labelledby="dialog-name" onCancel={(event) => {
    event.preventDefault();
    if (!pending) onClose();
  }}>
    <div className="dialog-head"><h2 id="dialog-name">{title}</h2>
      <button className="icon-button" aria-label="Close dialog" type="button" disabled={pending} onClick={onClose}><X size={18} /></button>
    </div>
    {children}
  </dialog>;
}

export function TradeForm({ trade, save, pending, onClose }: {
  trade?: Trade; save: (value: TradeInput) => void; pending: boolean; onClose: () => void;
}) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const get = (name: string) => String(fields.get(name) ?? "");
    save({
      symbol: get("symbol"), asset_class: get("asset_class") as TradeInput["asset_class"], side: get("side") as TradeInput["side"],
      entry_price: get("entry_price"), exit_price: get("exit_price"), quantity: get("quantity"), multiplier: get("multiplier"),
      fees: get("fees"), stop_price: get("stop_price") || null, entry_date: get("entry_date"), exit_date: get("exit_date"),
      strategy_tags: get("strategy_tags").split(/\r?\n/).map((tag) => tag.trim()).filter(Boolean), notes: get("notes"),
    });
  }

  const decimals = [
    ["entry_price", "Entry price", trade?.entry_price, true], ["exit_price", "Exit price", trade?.exit_price, true],
    ["quantity", "Position size", trade?.quantity, true], ["multiplier", "Contract multiplier", trade?.multiplier ?? "1", true],
    ["fees", "Fees (USD)", trade?.fees ?? "0", true], ["stop_price", "Initial stop (optional)", trade?.stop_price ?? "", false],
  ] as const;
  return <form onSubmit={submit} className="editor-form">
    <div className="form-grid">
      <label>Ticker<input name="symbol" defaultValue={trade?.symbol} placeholder="SPY" required maxLength={24} /></label>
      <label>Asset class<select name="asset_class" defaultValue={trade?.asset_class ?? "Stock"}>{assetClasses.map((asset) => <option key={asset}>{asset}</option>)}</select></label>
      <label>Direction<select name="side" defaultValue={trade?.side ?? "Long"}><option>Long</option><option>Short</option></select></label>
      {decimals.map(([name, label, value, required]) => <label key={name}>{label}
        <input name={name} defaultValue={value} required={required} inputMode="decimal" pattern="[0-9]{1,12}([.][0-9]{1,8})?" placeholder="0.00" />
      </label>)}
      <label>Entry date<input name="entry_date" type="date" defaultValue={trade?.entry_date} required /></label>
      <label>Exit date<input name="exit_date" type="date" defaultValue={trade?.exit_date} required /></label>
      <label className="span-two">Strategy tags<textarea name="strategy_tags" defaultValue={trade?.strategy_tags.join("\n")} placeholder="One tag per line" rows={2} maxLength={334} /></label>
      <label className="span-two">Notes<textarea name="notes" defaultValue={trade?.notes} rows={3} maxLength={4000} /></label>
    </div>
    <div className="dialog-actions"><button className="button secondary" type="button" onClick={onClose} disabled={pending}>Cancel</button>
      <button className="button primary" disabled={pending}>{pending ? "Saving…" : "Save trade"}</button></div>
  </form>;
}
