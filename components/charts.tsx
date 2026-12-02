"use client";

import { useState } from "react";
import { BarChart3, ChevronLeft, ChevronRight } from "lucide-react";
import { Area, AreaChart, Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { Analytics } from "@/lib/analytics";
import { monthName, signedUsd, usd } from "@/lib/display";

const green = "#54e6ba";
const red = "#fb8296";
const neutral = "#596980";
const axis = { fill: "#a0abc1", fontSize: 12 };
const tooltip = { background: "#141e2e", border: "1px solid #344359", borderRadius: 10, color: "#eef4ff" };
const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });
const dateLabel = (value: string) => value.length === 7 ? value : value.slice(5);
const dollarAxis = (value: number) => `$${compact.format(value)}`;

export function Charts({ data, initialMonth }: { data: Analytics; initialMonth: string }) {
  const [period, setPeriod] = useState<"daily" | "monthly">("daily");
  const [group, setGroup] = useState<"strategies" | "tickers">("strategies");
  const categories = data[group].slice(0, 8);
  const equity = data.equity.map((point) => ({ ...point, plot: Number(point.value) }));
  const bars = data[period].map((point) => ({ ...point, plot: Number(point.value) }));

  return <>
    <div className="chart-grid">
      <section className="panel chart-panel">
        <div className="section-head"><div><h2>Equity curve</h2><p>Cumulative realized P&amp;L</p></div><span className="chart-legend"><i /> Net P&amp;L</span></div>
        {equity.length ? <div className="chart-area" aria-label="Equity curve chart">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <AreaChart data={equity} margin={{ top: 12, right: 12, bottom: 0, left: 6 }}>
              <defs><linearGradient id="equity-fill" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor={green} stopOpacity={0.32} /><stop offset="100%" stopColor={green} stopOpacity={0.015} /></linearGradient></defs>
              <CartesianGrid vertical={false} stroke="#243247" strokeDasharray="4 5" />
              <XAxis dataKey="date" tickFormatter={dateLabel} tick={axis} axisLine={false} tickLine={false} minTickGap={26} />
              <YAxis tickFormatter={dollarAxis} tick={axis} axisLine={false} tickLine={false} width={55} />
              <Tooltip contentStyle={tooltip} content={({ active, payload }) => {
                const point = active && payload?.[0]?.payload as (typeof equity)[number] | false | undefined;
                return point ? <div className="chart-tooltip">{point.date}<strong>{usd(point.value)}</strong></div> : null;
              }} />
              <Area type="linear" dataKey="plot" name="Net P&L" stroke={green} strokeWidth={2.5} fill="url(#equity-fill)" dot={equity.length === 1} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </div> : <ChartEmpty />}
      </section>
      <section className="panel chart-panel">
        <div className="section-head">
          <div><h2>Period P&amp;L</h2><p>Closed trade results</p></div>
          <div className="segmented" aria-label="Chart period">
            <button type="button" aria-pressed={period === "daily"} onClick={() => setPeriod("daily")}>Daily</button>
            <button type="button" aria-pressed={period === "monthly"} onClick={() => setPeriod("monthly")}>Monthly</button>
          </div>
        </div>
        {bars.length ? <div className="chart-area" aria-label="Period profit and loss chart">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={bars} margin={{ top: 12, right: 8, bottom: 0, left: 2 }}>
              <CartesianGrid vertical={false} stroke="#243247" strokeDasharray="4 5" />
              <XAxis dataKey="date" tickFormatter={dateLabel} tick={axis} axisLine={false} tickLine={false} minTickGap={24} />
              <YAxis tickFormatter={dollarAxis} tick={axis} axisLine={false} tickLine={false} width={55} />
              <Tooltip cursor={{ fill: "#202c40" }} content={({ active, payload }) => {
                const point = active && payload?.[0]?.payload as (typeof bars)[number] | false | undefined;
                return point ? <div className="chart-tooltip">{point.date}<strong>{signedUsd(point.value)}</strong></div> : null;
              }} />
              <Bar dataKey="plot" name="P&L" radius={[3, 3, 3, 3]} maxBarSize={38} isAnimationActive={false}>
                {bars.map((point) => <Cell key={point.date} fill={point.direction < 0 ? red : point.direction > 0 ? green : neutral} />)}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div> : <ChartEmpty />}
      </section>
    </div>
    <div className="chart-grid secondary-charts">
      <Calendar daily={data.daily} initialMonth={initialMonth} />
      <section className="panel chart-panel">
        <div className="section-head">
          <div><h2>Trade outcomes</h2><p>{data[group].length > 8 ? "Top eight groups by trade count" : "Wins, losses and breakeven"}</p></div>
          <div className="segmented" aria-label="Group outcomes by">
            <button type="button" aria-pressed={group === "strategies"} onClick={() => setGroup("strategies")}>Strategy</button>
            <button type="button" aria-pressed={group === "tickers"} onClick={() => setGroup("tickers")}>Ticker</button>
          </div>
        </div>
        {categories.length ? <div className="outcomes">
          <div className="outcome-legend"><span><i className="win-bg" /> Wins</span><span><i className="loss-bg" /> Losses</span><span><i className="flat-bg" /> Breakeven</span></div>
          {categories.map((item) => {
            const count = item.wins + item.losses + item.flat;
            return <div key={item.name} className="outcome-row">
              <div><span>{item.name || "Untagged"}</span><small>{item.wins}W / {item.losses}L{item.flat ? ` / ${item.flat} BE` : ""}</small></div>
              <div className="outcome-track" title={`${item.wins} wins, ${item.losses} losses, ${item.flat} breakeven`}>
                <i className="win-bg" style={{ width: `${100 * item.wins / count}%` }} />
                <i className="loss-bg" style={{ width: `${100 * item.losses / count}%` }} />
                <i className="flat-bg" style={{ width: `${100 * item.flat / count}%` }} />
              </div>
            </div>;
          })}
        </div> : <ChartEmpty />}
      </section>
    </div>
  </>;
}

function ChartEmpty() {
  return <div className="chart-area chart-empty"><BarChart3 size={25} aria-hidden /><span>No closed trades to chart</span></div>;
}

function Calendar({ daily, initialMonth }: { daily: Analytics["daily"]; initialMonth: string }) {
  const [month, setMonth] = useState(initialMonth);
  const [year, index] = month.split("-").map(Number);
  const firstDay = new Date(`${month}-01T00:00:00Z`);
  const lastDay = new Date(firstDay);
  lastDay.setUTCMonth(index, 0);
  const days = lastDay.getUTCDate();
  const offset = (firstDay.getUTCDay() + 6) % 7;
  const values = new Map(daily.map((day) => [day.date, day]));
  function move(delta: number) {
    const next = new Date(firstDay);
    next.setUTCMonth(index - 1 + delta);
    setMonth(next.toISOString().slice(0, 7));
  }

  return <section className="panel chart-panel">
    <div className="section-head">
      <div><h2>Trading calendar</h2><p>{monthName(month)}</p></div>
      <div className="calendar-controls">
        <button className="icon-button" type="button" aria-label="Previous month" onClick={() => move(-1)} disabled={year === 1 && index === 1}><ChevronLeft size={17} /></button>
        <button className="icon-button" type="button" aria-label="Next month" onClick={() => move(1)} disabled={year >= 9999 && index === 12}><ChevronRight size={17} /></button>
      </div>
    </div>
    <div className="calendar">
      {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((weekday) => <div className="weekday" key={weekday}>{weekday}</div>)}
      {Array.from({ length: offset }, (_, i) => <div key={`spacer-${i}`} />)}
      {Array.from({ length: days }, (_, i) => {
        const key = `${month}-${String(i + 1).padStart(2, "0")}`;
        const point = values.get(key);
        const result = point ? signedUsd(point.value) : "No trades";
        return <div className={`calendar-day ${point?.direction === 1 ? "positive-day" : point?.direction === -1 ? "negative-day" : point ? "flat-day" : ""}`}
          key={key} title={`${key} · ${result}`} aria-label={`${key}, ${result}`} role="group">
          <span>{i + 1}</span>{point && <small>{result}</small>}
        </div>;
      })}
    </div>
  </section>;
}
