"use client";

import { useEffect, useRef, useState } from "react";
import { companyName } from "@/lib/companies";
import { fmtPct, fmtQty, fmtSignedUsd, fmtUsd, pnlClass } from "@/lib/format";
import { layoutTiles, MORE_KEY } from "@/lib/treemap";
import type { Position } from "@/lib/types";
import { Empty, Panel } from "./Panel";

export function pnlColor(pct: number): string {
  if (pct <= -5) return "#8b1e2b";
  if (pct <= -2) return "#b02a39";
  if (pct < -0.5) return "#7a2c34";
  if (pct <= 0.5) return "#3a424d";
  if (pct < 2) return "#1e5b4e";
  if (pct < 5) return "#0a8a73";
  return "#08a888";
}

export function Heatmap({
  positions,
  selected,
  onSelect,
}: {
  positions: Position[];
  selected?: string | null;
  onSelect?: (t: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const hasPositions = positions.length > 0;
  const [size, setSize] = useState({ w: 300, h: 150 });
  const [active, setActive] = useState<string | null>(null);
  const [moreOpen, setMoreOpen] = useState(false);
  const wasGrouped = useRef(false);

  useEffect(() => {
    const el = ref.current;
    if (!hasPositions || !el || typeof ResizeObserver === "undefined") return;
    const measure = () => {
      const w = Math.round(el.clientWidth) || 300;
      const h = Math.round(el.clientHeight) || 150;
      setSize((s) => (Math.abs(s.w - w) < 3 && Math.abs(s.h - h) < 3 ? s : { w, h }));
    };
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    measure();
    return () => ro.disconnect();
  }, [hasPositions]);

  const { rects, grouped } = layoutTiles(
    positions.map((p) => ({ key: p.ticker, value: p.market_value })),
    size.w,
    size.h,
    { wasGrouped: wasGrouped.current },
  );
  wasGrouped.current = grouped.length > 0;
  const byTicker = new Map(positions.map((p) => [p.ticker, p]));
  const total = positions.reduce((s, p) => s + Math.max(p.market_value, 0), 0);
  const focusKey = selected ?? active;
  const focus = focusKey ? byTicker.get(focusKey) : undefined;
  const groupedPositions = grouped.map((t) => byTicker.get(t)).filter((p): p is Position => !!p);

  const choose = (t: string) => {
    setActive(t);
    setMoreOpen(false);
    onSelect?.(t);
  };

  return (
    <Panel title="Portfolio Heatmap" className="h-full" testId="heatmap">
      {positions.length === 0 ? (
        <Empty hint="Tiles are sized by weight and colored by P&L">No positions yet</Empty>
      ) : (
        <div className="absolute inset-0 flex min-w-0 flex-col overflow-hidden">
          <div ref={ref} className="relative min-h-0 flex-1 overflow-hidden p-0.5">
            {rects.map((r) => {
              const isMore = r.key === MORE_KEY;
              const p = byTicker.get(r.key);
              if (!isMore && !p) return null;
              const label = isMore ? `+${grouped.length} more` : r.key;
              const pct = p?.unrealized_pnl_percent ?? 0;
              const roomy = !isMore && r.w > 100 && r.h > 70;
              const showPct = !isMore && r.w >= 56 && r.h >= 40;
              const isSelected = !isMore && selected === r.key;
              const fs = Math.max(
                9,
                Math.min(showPct ? 14 : 12, (r.w - 10) / (label.length * 0.62)),
              );
              return (
                <button
                  type="button"
                  onClick={() => (isMore ? setMoreOpen((o) => !o) : choose(r.key))}
                  key={r.key}
                  data-testid={`heatmap-cell-${isMore ? "more" : r.key}`}
                  data-pnl={isMore ? undefined : pct >= 0 ? "profit" : "loss"}
                  data-selected={isSelected ? "true" : undefined}
                  aria-pressed={isMore ? moreOpen : isSelected}
                  title={
                    p
                      ? `${r.key}  ${fmtUsd(p.market_value)}  ${fmtPct(pct)}  (${fmtUsd(p.unrealized_pnl)})`
                      : groupedPositions.map((g) => g.ticker).join(", ")
                  }
                  className="group absolute overflow-hidden p-0.5 text-left"
                  style={{
                    left: r.x,
                    top: r.y,
                    width: r.w,
                    height: r.h,
                    zIndex: isSelected ? 1 : 0,
                  }}
                >
                  <div
                    className={`flex h-full w-full min-w-0 cursor-pointer flex-col items-center justify-center overflow-hidden rounded-md border px-0.5 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] transition duration-200 group-hover:border-white/40 group-hover:brightness-125 ${isSelected ? "border-white ring-2 ring-inset ring-white brightness-110" : "border-white/10"}`}
                    style={{ background: isMore ? "#2b3340" : pnlColor(pct) }}
                  >
                    <span
                      className="block max-w-full truncate font-bold leading-tight tracking-wide"
                      style={{ fontSize: fs }}
                    >
                      {label}
                    </span>
                    {showPct && (
                      <span className="num max-w-full truncate text-[11px] leading-tight text-white/90">
                        {fmtPct(pct)}
                      </span>
                    )}
                    {roomy && p && (
                      <span className="num max-w-full truncate text-[10px] leading-tight text-white/70">
                        {fmtUsd(p.market_value)}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
          <div
            data-testid="heatmap-detail"
            className="h-14 shrink-0 overflow-y-auto overflow-x-hidden border-t border-line bg-black/15 px-2 py-1 text-[11px]"
          >
            {moreOpen && groupedPositions.length > 0 ? (
              <div className="flex flex-wrap gap-1">
                {groupedPositions.map((g) => (
                  <button
                    type="button"
                    key={g.ticker}
                    data-testid={`heatmap-more-${g.ticker}`}
                    onClick={() => choose(g.ticker)}
                    className="num rounded border border-line px-1.5 py-0.5 text-white"
                  >
                    {g.ticker}{" "}
                    <span className={pnlClass(g.unrealized_pnl_percent)}>
                      {fmtPct(g.unrealized_pnl_percent)}
                    </span>
                  </button>
                ))}
              </div>
            ) : focus ? (
              <div className="num flex flex-wrap items-center gap-x-3 gap-y-0.5">
                <span className="text-xs font-bold text-white">{focus.ticker}</span>
                {companyName(focus.ticker) && (
                  <span
                    title={companyName(focus.ticker) ?? undefined}
                    className="max-w-32 truncate font-sans text-muted"
                  >
                    {companyName(focus.ticker)}
                  </span>
                )}
                <span className="text-muted">
                  Qty <span className="text-white">{fmtQty(focus.quantity)}</span>
                </span>
                <span className="text-muted">
                  Value <span className="text-white">{fmtUsd(focus.market_value)}</span>
                </span>
                <span className="text-muted">
                  Weight{" "}
                  <span className="text-white">
                    {total > 0 ? ((focus.market_value / total) * 100).toFixed(1) : "0.0"}%
                  </span>
                </span>
                <span className="text-muted">
                  P&L{" "}
                  <span className={pnlClass(focus.unrealized_pnl)}>
                    {fmtSignedUsd(focus.unrealized_pnl)} ({fmtPct(focus.unrealized_pnl_percent)})
                  </span>
                </span>
              </div>
            ) : (
              <span className="text-muted/80">Tap a tile for position details</span>
            )}
          </div>
        </div>
      )}
    </Panel>
  );
}
