"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import { Activity, ArrowDown, BookOpen, CalendarDays, ChevronLeft, ChevronRight, CircleDollarSign, Download, Layers3, LayoutDashboard, LogOut, Plus, Scale, Target, Upload, UserRound } from "lucide-react";
import type { Analytics } from "@/lib/analytics";
import { tradePnl } from "@/lib/analytics";
import { csvMaxBytes, csvMaxTrades } from "@/lib/csv-limits";
import { signedUsd, tone, usd } from "@/lib/display";
import type { Trade, TradeFilters, TradeInput } from "@/lib/trade";
import { signOut } from "@/app/login/actions";
import { Brand } from "./brand";
import { Charts } from "./charts";
import { Dialog, TradeForm } from "./trade-form";

type Props = {
  trades: Trade[]; data: Analytics; filters: TradeFilters; strategies: string[];
  displayName: string; email: string; initialMonth: string; status: string;
};
type Modal = { kind: "new" | "import" | "profile" } | { kind: "view" | "edit" | "delete"; trade: Trade };
const pageSize = 15;

export function Dashboard({ trades, data, filters, strategies, displayName, email, initialMonth, status }: Props) {
  const router = useRouter();
  const [refreshing, startTransition] = useTransition();
  const [modal, setModal] = useState<Modal | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(status);
  const [page, setPage] = useState(1);
  const activeFilters = Object.values(filters).some(Boolean);
  const totalPages = Math.max(1, Math.ceil(trades.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visibleTrades = trades.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const { metrics } = data;
  const cards = [
    { label: "Total net P&L", value: signedUsd(metrics.net), note: "After fees · USD", icon: CircleDollarSign, tone: tone(metrics.net) },
    { label: "Win rate", value: metrics.winRate === null ? "—" : `${metrics.winRate}%`, note: `${metrics.wins} wins · ${metrics.losses} losses`, icon: Target },
    { label: "Profit factor", value: metrics.profitFactor === null ? "—" : metrics.profitFactor === "∞" ? "∞" : `${metrics.profitFactor}×`, note: "Gross wins ÷ gross losses", icon: Scale },
    { label: "Average R:R", value: metrics.averageR === null ? "—" : `${metrics.averageR}R`, note: `${metrics.rCount} trades with a stop`, icon: Activity },
    { label: "Max drawdown", value: usd(metrics.drawdown), note: "Daily close peak to trough", icon: ArrowDown },
    { label: "Total trades", value: String(metrics.trades), note: `${metrics.flat} breakeven`, icon: Layers3 },
  ];

  function open(next: Modal) { setError(""); setModal(next); }
  function close() { setModal(null); setError(""); }

  async function mutate(url: string, init: RequestInit, success: string | ((response: Response) => Promise<string>)) {
    if (pending) return;
    setError(""); setMessage(""); setPending(true);
    try {
      const response = await fetch(url, init);
      if (!response.ok) {
        const body: { error?: string } = await response.json().catch(() => ({}));
        throw new Error(body.error ?? "Request failed. Try again.");
      }
      setMessage(typeof success === "string" ? success : await success(response));
      close();
      startTransition(() => router.refresh());
    } catch (error) {
      setError(error instanceof Error ? error.message : "Request failed. Try again.");
    } finally { setPending(false); }
  }

  function save(trade: TradeInput) {
    const editing = modal?.kind === "edit";
    void mutate(editing ? `/api/trades/${modal.trade.id}` : "/api/trades", {
      method: editing ? "PATCH" : "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(trade),
    }, editing ? "Trade updated." : "Trade added.");
  }

  function changeFilters(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const query = new URLSearchParams();
    for (const [name, value] of values) if (String(value).trim()) query.set(name, String(value).trim());
    setPage(1); setMessage("");
    startTransition(() => router.push(`/dashboard${query.size ? `?${query}` : ""}#journal`, { scroll: false }));
  }

  return <div className="workspace">
    <aside className="sidebar">
      <a href="#overview" aria-label="TradeLedger overview"><Brand /></a>
      <nav aria-label="Workspace">
        <a href="#overview"><LayoutDashboard size={18} /> Overview</a>
        <a href="#journal"><BookOpen size={18} /> Trade journal</a>
      </nav>
      <div className="sidebar-account">
        <button className="account" type="button" onClick={() => open({ kind: "profile" })}><span className="avatar"><UserRound size={17} /></span>
          <span><strong>{displayName || "My profile"}</strong><small>{email}</small></span></button>
        <form action={signOut}><button className="icon-button" aria-label="Sign out" title="Sign out"><LogOut size={18} /></button></form>
      </div>
    </aside>

    <main className="main" id="overview">
      <header className="page-head">
        <div><p className="context"><CalendarDays size={16} /> Realized performance <span>·</span> USD</p>
          <h1>Trading Overview</h1><p className="muted">Track your performance and review every closed trade.</p></div>
        <div className="page-actions">
          <button className="button secondary" type="button" onClick={() => open({ kind: "import" })}><Upload size={17} /> Import CSV</button>
          <button className="button primary" type="button" onClick={() => open({ kind: "new" })}><Plus size={19} /> Log trade</button>
        </div>
      </header>
      {message && <p className="notice" role="status">{message}</p>}
      {error && !modal && <p className="error" role="alert">{error}</p>}
      <section aria-label="Performance summary" className="metrics">
        {cards.map(({ label, value, note, icon: Icon, tone: color }) => <article className="panel metric" key={label}>
          <div><h2>{label}</h2><span><Icon size={17} aria-hidden /></span></div>
          <strong className={color} title={value}>{value}</strong>
          <p>{note}</p>
        </article>)}
      </section>
      <Charts data={data} initialMonth={initialMonth} />

      <section id="journal" className="panel journal" aria-busy={refreshing}>
        <div className="section-head journal-head"><div><h2>Trade journal</h2><p>{trades.length} {trades.length === 1 ? "trade" : "trades"}{activeFilters ? " matching filters. Filters apply to all charts." : " recorded"}</p></div>
          {refreshing && <span className="muted" role="status">Updating…</span>}
        </div>
        <form key={JSON.stringify(filters)} onSubmit={changeFilters} className="filters">
          <label>Ticker<input name="symbol" defaultValue={filters.symbol} maxLength={24} placeholder="Search ticker" /></label>
          <label>Exit date from<input name="from" type="date" defaultValue={filters.from} /></label>
          <label>Exit date to<input name="to" type="date" defaultValue={filters.to} /></label>
          <label>Strategy<select name="strategy" defaultValue={filters.strategy ?? ""}>
            <option value="">All strategies</option>
            {filters.strategy && !strategies.includes(filters.strategy) && <option>{filters.strategy}</option>}
            {strategies.map((strategy) => <option key={strategy}>{strategy}</option>)}
          </select></label>
          <button className="button secondary" disabled={refreshing}>Apply filters</button>
          {activeFilters && <button className="text-button" type="button" disabled={refreshing} onClick={() => {
            setPage(1); setMessage(""); startTransition(() => router.push("/dashboard#journal", { scroll: false }));
          }}>Clear</button>}
        </form>
        {visibleTrades.length ? <>
          <div className="table-scroll" tabIndex={0} role="region" aria-label="Closed trades">
            <table><thead><tr><th>Ticker</th><th>Side</th><th>Exit date</th><th>Strategy</th><th className="numeric">Net P&amp;L</th><th scope="col" aria-label="Actions" /></tr></thead>
              <tbody>{visibleTrades.map((trade) => {
                const pnl = tradePnl(trade).toFixed(2);
                return <tr key={trade.id}>
                  <td><strong>{trade.symbol}</strong><small>{trade.asset_class}</small></td><td><span className={`side ${trade.side.toLowerCase()}`}>{trade.side}</span></td>
                  <td>{trade.exit_date}</td><td><div className="tags">{trade.strategy_tags.length ? trade.strategy_tags.map((tag) => <span key={tag}>{tag}</span>) : "—"}</div></td>
                  <td className={`numeric ${tone(pnl)}`}>{signedUsd(pnl)}</td>
                  <td className="numeric"><button className="text-button" type="button" aria-label={`View ${trade.symbol} trade closing ${trade.exit_date}`} onClick={() => open({ kind: "view", trade })}>View</button></td>
                </tr>;
              })}</tbody>
            </table>
          </div>
          {totalPages > 1 && <div className="pagination">
            <span>Page {currentPage} of {totalPages}</span>
            <button className="icon-button" aria-label="Previous page" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}><ChevronLeft size={17} /></button>
            <button className="icon-button" aria-label="Next page" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}><ChevronRight size={17} /></button>
          </div>}
        </> : <div className="journal-empty">
          <BookOpen size={28} aria-hidden />
          <h3>{activeFilters ? "No matching trades" : "Your journal is empty"}</h3>
          <p>{activeFilters ? "Clear or adjust your filters to see more trades." : "Log a closed trade, import a CSV, or add sample trades to explore the dashboard."}</p>
          {!activeFilters && <button className="button secondary" type="button" disabled={pending || refreshing} onClick={() => void mutate("/api/trades/sample", { method: "POST" }, async (response) => {
            const { imported }: { imported: number } = await response.json();
            return imported ? `Added ${imported} sample trades.` : "Sample trades already exist.";
          })}>{pending ? "Adding sample trades…" : "Add sample trades"}</button>}
        </div>}
      </section>
    </main>

    {modal && <Dialog title={modal.kind === "new" ? "Log a closed trade" : modal.kind === "edit" ? "Edit trade" : modal.kind === "view" ? modal.trade.symbol : modal.kind === "delete" ? "Delete trade" : modal.kind === "import" ? "Import closed trades" : "Your profile"} pending={pending} onClose={close}>
      {error && <p role="alert" className="error">{error}</p>}
      {(modal.kind === "new" || modal.kind === "edit") && <TradeForm trade={modal.kind === "edit" ? modal.trade : undefined} save={save} pending={pending} onClose={close} />}
      {modal.kind === "view" && <TradeDetails trade={modal.trade} onEdit={() => open({ kind: "edit", trade: modal.trade })} onDelete={() => open({ kind: "delete", trade: modal.trade })} />}
      {modal.kind === "delete" && <div className="form-stack">
        <p>Delete the {modal.trade.symbol} trade that closed on {modal.trade.exit_date}?</p>
        <div className="dialog-actions"><button className="button secondary" disabled={pending} onClick={() => open({ kind: "view", trade: modal.trade })}>Cancel</button>
          <button className="button danger" disabled={pending} onClick={() => void mutate(`/api/trades/${modal.trade.id}`, { method: "DELETE" }, "Trade deleted.")}>{pending ? "Deleting…" : "Delete trade"}</button></div>
      </div>}
      {modal.kind === "import" && <form className="form-stack" onSubmit={(event) => {
        event.preventDefault();
        const file = new FormData(event.currentTarget).get("csv");
        if (!(file instanceof File) || !file.size || !file.name.toLowerCase().endsWith(".csv")) {
          setError("Choose a .csv file.");
          return;
        }
        if (file.size > csvMaxBytes) { setError(`Choose a file up to ${csvMaxBytes / 1024} KB.`); return; }
        void mutate("/api/trades/import", { method: "POST", headers: { "Content-Type": "text/csv" }, body: file }, async (response) => {
          const { imported, skipped }: { imported: number; skipped: number } = await response.json();
          return `Imported ${imported} trades. Skipped ${skipped} previously imported rows.`;
        });
      }}>
        <p className="muted">Upload a .csv file with one row per closed trade and USD values. Each file can contain up to {csvMaxTrades} trades and be up to {csvMaxBytes / 1024} KB.</p>
        <a className="text-button download" href="/trades-template.csv" download><Download size={17} /> Download CSV template</a>
        <label>CSV file<input type="file" name="csv" accept=".csv,text/csv" required /></label>
        <div className="dialog-actions"><button className="button primary" disabled={pending}>{pending ? "Importing…" : "Import trades"}</button></div>
      </form>}
      {modal.kind === "profile" && <form className="form-stack" onSubmit={(event) => {
        event.preventDefault();
        const name = new FormData(event.currentTarget).get("display_name");
        void mutate("/api/profile", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ display_name: name }) }, "Profile updated.");
      }}>
        <label>Email<input readOnly value={email} /></label>
        <label>Display name<input name="display_name" defaultValue={displayName} maxLength={80} /></label>
        <div className="dialog-actions"><button className="button primary" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button></div>
      </form>}
    </Dialog>}
  </div>;
}

function TradeDetails({ trade, onEdit, onDelete }: { trade: Trade; onEdit: () => void; onDelete: () => void }) {
  const pnl = tradePnl(trade).toFixed(2);
  const details = [
    ["Net P&L", signedUsd(pnl)], ["Asset class", trade.asset_class], ["Side", trade.side],
    ["Entry price", trade.entry_price], ["Exit price", trade.exit_price], ["Initial stop", trade.stop_price ?? "—"],
    ["Position size", trade.quantity], ["Multiplier", trade.multiplier], ["Fees", usd(trade.fees)],
    ["Entry date", trade.entry_date], ["Exit date", trade.exit_date], ["Strategy tags", trade.strategy_tags.join(", ") || "—"],
  ];
  return <>
    <dl className="form-grid details">{details.map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    {trade.notes && <div className="trade-notes"><h3>Notes</h3><p>{trade.notes}</p></div>}
    <div className="dialog-actions"><button className="button secondary" onClick={onDelete}>Delete</button><button className="button primary" onClick={onEdit}>Edit trade</button></div>
  </>;
}
