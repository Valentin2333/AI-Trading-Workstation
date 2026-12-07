"use client";

import { useMemo, useState } from "react";
import { companyName } from "@/lib/companies";
import { fmtUsd } from "@/lib/format";
import { sessionChangePct } from "@/lib/portfolio";
import type { History } from "@/lib/prices";
import type { PriceFrame } from "@/lib/types";
import { Delta } from "./Delta";
import { type HoverPoint, LineChart } from "./LineChart";
import { Empty, Panel, Skeleton } from "./Panel";

const RANGES = [
  { id: "live", label: "LIVE", secs: 30 },
  { id: "1m", label: "1m", secs: 60 },
  { id: "5m", label: "5m", secs: 300 },
  { id: "all", label: "ALL", secs: Number.POSITIVE_INFINITY },
] as const;

type RangeId = (typeof RANGES)[number]["id"];

export function MainChart({
  ticker,
  history,
  prices,
}: {
  ticker: string | null;
  history: History;
  prices: PriceFrame;
}) {
  const [range, setRange] = useState<RangeId>("all");
  const [hover, setHover] = useState<HoverPoint | null>(null);
  const all = ticker ? (history[ticker] ?? []) : [];
  const u = ticker ? prices[ticker] : undefined;
  const pct = sessionChangePct(u);
  const name = ticker ? companyName(ticker) : null;

  const data = useMemo(() => {
    const secs = RANGES.find((r) => r.id === range)?.secs ?? Number.POSITIVE_INFINITY;
    if (!Number.isFinite(secs) || all.length === 0) return all;
    const cutoff = all[all.length - 1].time - secs;
    return all.filter((p) => p.time >= cutoff);
  }, [all, range]);

  const base = u?.open_price ?? all[0]?.value;
  const shownPrice = hover?.value ?? u?.price;
  const shownPct = hover && base ? ((hover.value - base) / base) * 100 : pct;

  return (
    <Panel
      title={ticker ? `${ticker} — Live` : "Chart"}
      testId="main-chart"
      className="h-full"
      right={
        <div role="tablist" aria-label="Chart range" className="flex items-center gap-1">
          {RANGES.map((r) => (
            <button
              key={r.id}
              type="button"
              role="tab"
              aria-selected={range === r.id}
              onClick={() => setRange(r.id)}
              className={`num h-7 min-w-9 rounded px-2 text-[10px] font-medium transition-colors ${
                range === r.id
                  ? "bg-brand/20 text-brand"
                  : "text-muted hover:bg-white/5 hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      }
    >
      {!ticker ? (
        <Empty>Select a ticker</Empty>
      ) : all.length < 2 ? (
        <div className="flex h-full flex-col gap-3 p-4">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="min-h-0 flex-1" />
          <p className="text-center text-xs text-muted">Collecting price data…</p>
        </div>
      ) : (
        <div className="flex h-full flex-col">
          <div
            data-testid="chart-legend"
            className="flex shrink-0 flex-wrap items-baseline gap-x-3 gap-y-0.5 border-b border-line/50 px-3 py-1.5"
          >
            <span className="text-sm font-bold tracking-wide text-white">{ticker}</span>
            {name && (
              <span title={name} className="max-w-44 truncate text-[11px] text-muted">
                {name}
              </span>
            )}
            <span className="num text-base font-semibold text-white">{fmtUsd(shownPrice)}</span>
            <Delta value={shownPct} />
            <span className="num text-[10px] text-muted">
              {hover
                ? new Date(hover.time * 1000).toLocaleTimeString()
                : "since page load · vs session open"}
            </span>
          </div>
          <div data-testid="chart-canvas" className="relative min-h-0 flex-1">
            <LineChart
              data={data}
              baseline={base}
              onHover={setHover}
              className="absolute inset-0"
            />
          </div>
        </div>
      )}
    </Panel>
  );
}
