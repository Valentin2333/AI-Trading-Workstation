"use client";

import { type FormEvent, useState } from "react";
import { api } from "@/lib/api";
import { companyName } from "@/lib/companies";
import { sessionChangePct } from "@/lib/portfolio";
import type { History } from "@/lib/prices";
import type { PriceFrame } from "@/lib/types";
import { Delta } from "./Delta";
import { Empty, Panel } from "./Panel";
import { PriceCell } from "./PriceCell";
import { Sparkline } from "./Sparkline";

export function Watchlist({
  tickers,
  prices,
  history,
  selected,
  onSelect,
  onChanged,
}: {
  tickers: string[];
  prices: PriceFrame;
  history: History;
  selected: string | null;
  onSelect: (t: string) => void;
  onChanged: (tickers: string[]) => void;
}) {
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function add(e: FormEvent) {
    e.preventDefault();
    const t = input.trim().toUpperCase();
    if (!t) return;
    try {
      onChanged(await api.addTicker(t));
      setInput("");
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  async function remove(t: string) {
    try {
      onChanged(await api.removeTicker(t));
      setError(null);
    } catch (err) {
      setError((err as Error).message);
    }
  }

  const cols =
    "grid grid-cols-[minmax(0,1fr)_5.5rem_5rem_2.25rem] @[26rem]:grid-cols-[minmax(0,1fr)_5.5rem_5rem_4rem_2.25rem] items-center gap-2";
  return (
    <Panel title="Watchlist" className="h-full" testId="watchlist">
      <div className="@container flex h-full flex-col">
        <form onSubmit={add} className="flex shrink-0 gap-2 border-b border-line p-2">
          <input
            data-testid="watchlist-add-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Add ticker"
            aria-label="Add ticker"
            maxLength={10}
            autoCapitalize="characters"
            className="h-11 min-w-0 flex-1 rounded-md border border-line bg-bg px-3 text-base uppercase text-white outline-none transition placeholder:normal-case placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/30 md:h-8 md:text-xs"
          />
          <button
            type="submit"
            data-testid="watchlist-add-btn"
            className="h-11 rounded-md bg-purple px-4 text-sm font-semibold text-white transition hover:brightness-125 active:scale-95 md:h-8 md:text-xs"
          >
            Add
          </button>
        </form>
        {error && (
          <div
            role="alert"
            className="border-b border-down/30 bg-down/10 px-3 py-1.5 text-xs text-down"
          >
            {error}
          </div>
        )}
        <div
          className={`${cols} shrink-0 border-b border-line px-3 py-1.5 text-[10px] font-medium uppercase tracking-wider text-muted`}
        >
          <span>Symbol</span>
          <span className="text-right">Last</span>
          <span className="text-right">Chg %</span>
          <span className="hidden text-center @[26rem]:block">Trend</span>
          <span />
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto">
          {tickers.length === 0 ? (
            <Empty hint="Add a symbol above to start streaming">Watchlist is empty</Empty>
          ) : (
            <ul>
              {tickers.map((t) => {
                const u = prices[t];
                const pct = sessionChangePct(u);
                const active = selected === t;
                const name = companyName(t);
                return (
                  <li
                    key={t}
                    data-testid={`watchlist-row-${t}`}
                    onClick={() => onSelect(t)}
                    onKeyDown={(e) => e.key === "Enter" && onSelect(t)}
                    tabIndex={0}
                    role="button"
                    aria-pressed={active}
                    className={`${cols} min-h-12 cursor-pointer border-b border-line/50 border-l-2 px-3 py-1 text-xs transition-colors hover:bg-white/4 md:min-h-10 ${
                      active ? "border-l-brand bg-brand/10" : "border-l-transparent"
                    }`}
                  >
                    <span className="flex min-w-0 flex-col leading-tight">
                      <span className="text-[13px] font-semibold tracking-wide text-white">
                        {t}
                      </span>
                      {name && (
                        <span
                          data-testid={`company-${t}`}
                          title={name}
                          className="truncate text-[10px] font-normal text-muted"
                        >
                          {name}
                        </span>
                      )}
                    </span>
                    <span className="text-right text-[13px]">
                      <PriceCell ticker={t} price={u?.price} timestamp={u?.timestamp} />
                    </span>
                    <Delta value={pct} testId={`change-${t}`} title="Change vs session start" />
                    <Sparkline
                      className="hidden h-6 w-full @[26rem]:block"
                      data={history[t] ?? []}
                      color={pct != null && pct < 0 ? "#f85149" : "#3fb950"}
                    />
                    <button
                      type="button"
                      data-testid={`watchlist-remove-${t}`}
                      aria-label={`Remove ${t}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        void remove(t);
                      }}
                      className="grid size-9 place-items-center rounded-md text-lg text-muted transition hover:bg-down/15 hover:text-down"
                    >
                      ×
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
        <div className="shrink-0 border-t border-line px-3 py-1 text-[10px] text-muted">
          Chg % (session)
        </div>
      </div>
    </Panel>
  );
}
