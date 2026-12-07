"use client";

import { useMemo, useState } from "react";
import { companyName } from "@/lib/companies";
import { fmtPct, fmtQty, fmtUsd, pnlClass } from "@/lib/format";
import type { Position } from "@/lib/types";
import { Delta } from "./Delta";
import { Empty, Panel } from "./Panel";

type SortKey = "ticker" | "quantity" | "current_price" | "market_value" | "unrealized_pnl" | "pct";

const COLS: { key: SortKey; label: string; hide: string }[] = [
  { key: "ticker", label: "Ticker", hide: "" },
  { key: "quantity", label: "Qty", hide: "" },
  { key: "current_price", label: "Price", hide: "" },
  { key: "market_value", label: "Value", hide: "md:max-lg:hidden" },
  { key: "unrealized_pnl", label: "P&L", hide: "" },
  { key: "pct", label: "%", hide: "" },
];

function sortValue(p: Position, key: SortKey): number | string {
  if (key === "ticker") return p.ticker;
  if (key === "pct") return p.unrealized_pnl_percent;
  return p[key] ?? 0;
}

export function PositionsTable({
  positions,
  selected,
  onSelect,
}: {
  positions: Position[];
  selected?: string | null;
  onSelect?: (t: string) => void;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "market_value", dir: -1 });
  const total = positions.reduce((s, p) => s + p.market_value, 0);

  const rows = useMemo(() => {
    const out = positions.slice();
    out.sort((a, b) => {
      const x = sortValue(a, sort.key);
      const y = sortValue(b, sort.key);
      const c = typeof x === "string" ? x.localeCompare(y as string) : x - (y as number);
      return c * sort.dir;
    });
    return out;
  }, [positions, sort]);

  const toggle = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "ticker" ? 1 : -1 },
    );

  return (
    <Panel
      title="Positions"
      className="h-full"
      testId="positions"
      right={
        positions.length > 0 ? (
          <span className="num rounded-full bg-white/5 px-2 py-0.5 text-[10px] text-muted">
            {positions.length}
          </span>
        ) : null
      }
    >
      {positions.length === 0 ? (
        <Empty hint="Buy a ticker with the trade bar or ask the AI">No positions yet</Empty>
      ) : (
        <div className="h-full overflow-auto">
          <table className="w-full border-collapse text-xs max-md:block">
            <thead className="sticky top-0 z-10 bg-panel text-[10px] uppercase tracking-wider text-muted max-md:block">
              <tr className="border-b border-line max-md:flex max-md:gap-1 max-md:px-2 max-md:py-1.5">
                {COLS.map((c) => (
                  <th
                    key={c.key}
                    aria-sort={
                      sort.key === c.key ? (sort.dir === 1 ? "ascending" : "descending") : "none"
                    }
                    className={`font-medium md:px-3 md:py-2 ${c.hide} ${
                      c.key === "ticker" ? "text-left" : "text-right"
                    } ${c.key === "quantity" || c.key === "current_price" ? "max-md:hidden" : ""}`}
                  >
                    <button
                      type="button"
                      onClick={() => toggle(c.key)}
                      className={`inline-flex min-h-9 items-center gap-1 uppercase tracking-wider hover:text-white ${
                        sort.key === c.key ? "text-white" : ""
                      }`}
                    >
                      {c.label}
                      <span aria-hidden className="text-[8px]">
                        {sort.key === c.key ? (sort.dir === 1 ? "▲" : "▼") : ""}
                      </span>
                    </button>
                  </th>
                ))}
                <th className="hidden px-3 py-2 text-left font-medium xl:table-cell">Weight</th>
              </tr>
            </thead>
            <tbody className="num max-md:block max-md:space-y-1.5 max-md:p-2">
              {rows.map((p) => {
                const name = companyName(p.ticker);
                const weight = total > 0 ? (p.market_value / total) * 100 : 0;
                return (
                  <tr
                    key={p.ticker}
                    data-testid={`positions-row-${p.ticker}`}
                    onClick={() => onSelect?.(p.ticker)}
                    className={`cursor-pointer border-b border-line/50 transition-colors hover:bg-white/6 max-md:grid max-md:grid-cols-[1fr_auto] max-md:gap-x-3 max-md:gap-y-0.5 max-md:rounded-lg max-md:border max-md:border-line max-md:bg-raised max-md:px-3 max-md:py-2 ${
                      selected === p.ticker ? "bg-brand/10" : "md:even:bg-white/2"
                    }`}
                  >
                    <td className="px-3 py-1.5 font-sans text-[13px] font-semibold text-white max-md:col-start-1 max-md:row-start-1 max-md:p-0">
                      {p.ticker}
                      {name && (
                        <span
                          title={name}
                          className="block max-w-40 truncate text-[10px] font-normal text-muted max-md:max-w-full"
                        >
                          {name}
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-1.5 text-right max-md:col-start-1 max-md:row-start-2 max-md:p-0 max-md:text-left max-md:text-muted">
                      {fmtQty(p.quantity)} <span className="md:hidden">@ {fmtUsd(p.avg_cost)}</span>
                    </td>
                    <td className="px-3 py-1.5 text-right text-white max-md:hidden">
                      {fmtUsd(p.current_price)}
                    </td>
                    <td className="px-3 py-1.5 text-right max-md:col-start-2 max-md:row-start-1 max-md:p-0 max-md:font-semibold max-md:text-white md:max-lg:hidden">
                      {fmtUsd(p.market_value)}
                    </td>
                    <td
                      className={`px-3 py-1.5 text-right max-md:col-start-2 max-md:row-start-2 max-md:p-0 ${pnlClass(p.unrealized_pnl)}`}
                    >
                      {fmtUsd(p.unrealized_pnl)}
                      <span className="md:hidden"> · {fmtPct(p.unrealized_pnl_percent)}</span>
                    </td>
                    <td className="px-3 py-1.5 text-right max-md:hidden">
                      <Delta value={p.unrealized_pnl_percent} className="min-w-16" />
                    </td>
                    <td className="hidden px-3 py-1.5 xl:table-cell">
                      <div className="h-1.5 w-16 overflow-hidden rounded-full bg-white/8">
                        <div
                          className="h-full rounded-full bg-brand/70"
                          style={{ width: `${weight}%` }}
                        />
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </Panel>
  );
}
