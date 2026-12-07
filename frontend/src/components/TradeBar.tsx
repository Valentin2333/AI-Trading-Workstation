"use client";

import { useState } from "react";
import { api } from "@/lib/api";
import { fmtUsd } from "@/lib/format";
import type { Position, PriceFrame, Side } from "@/lib/types";

export function TradeBar({
  defaultTicker,
  onTraded,
  prices,
  cash,
  positions,
}: {
  defaultTicker?: string | null;
  onTraded: () => void;
  prices?: PriceFrame;
  cash?: number | null;
  positions?: Position[];
}) {
  const [ticker, setTicker] = useState("");
  const [qty, setQty] = useState("");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  const symbol = (ticker || defaultTicker || "").trim().toUpperCase();
  const q = Number(qty);
  const px = prices?.[symbol]?.price;
  const est = px !== undefined && Number.isFinite(q) && q > 0 ? q * px : null;

  const owned = positions?.find((p) => p.ticker === symbol)?.quantity ?? 0;
  const maxBuy = px && cash != null && px > 0 ? Math.floor((cash / px) * 1e4) / 1e4 : null;
  const overCash = est !== null && cash != null && est > cash;
  const overOwned = q > owned && owned >= 0 && positions !== undefined && q > 0 && est !== null;

  const setPct = (f: number) => {
    if (maxBuy === null) return;
    setQty(String(Math.floor(maxBuy * f * 1e4) / 1e4));
  };

  async function submit(side: Side) {
    if (!symbol) return setMsg({ ok: false, text: "Enter a ticker" });
    if (!Number.isFinite(q) || q <= 0) return setMsg({ ok: false, text: "Enter a quantity > 0" });
    setBusy(true);
    try {
      await api.trade({ ticker: symbol, quantity: q, side });
      setMsg({ ok: true, text: `${side === "buy" ? "Bought" : "Sold"} ${q} ${symbol}` });
      setQty("");
      onTraded();
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setBusy(false);
    }
  }

  const field =
    "h-11 w-full rounded-md border border-line bg-bg px-3 text-base text-white outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/30 md:h-9 md:text-sm";
  const btn =
    "h-11 rounded-md px-5 text-sm font-semibold text-white transition active:scale-95 disabled:opacity-50 md:h-9 md:min-w-20";
  return (
    <div className="grid shrink-0 grid-cols-2 items-center gap-2 rounded-lg border border-line bg-panel p-2 md:flex-wrap shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] md:flex md:px-3">
      <span className="hidden items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent md:flex">
        <span aria-hidden className="h-3 w-0.5 rounded-full bg-accent" />
        Trade
      </span>
      <input
        data-testid="trade-ticker"
        value={ticker}
        onChange={(e) => setTicker(e.target.value)}
        placeholder={defaultTicker ?? "Ticker"}
        aria-label="Ticker"
        maxLength={10}
        autoCapitalize="characters"
        className={`${field} uppercase placeholder:normal-case md:w-28`}
      />
      <input
        data-testid="trade-quantity"
        value={qty}
        onChange={(e) => setQty(e.target.value)}
        placeholder="Qty"
        aria-label="Quantity"
        inputMode="decimal"
        className={`${field} md:w-28`}
      />
      <button
        type="button"
        data-testid="trade-buy"
        disabled={busy}
        onClick={() => void submit("buy")}
        className={`${btn} bg-[#1f883d] hover:bg-[#2a9d4b]`}
      >
        Buy
      </button>
      <button
        type="button"
        data-testid="trade-sell"
        disabled={busy}
        onClick={() => void submit("sell")}
        className={`${btn} bg-[#b62324] hover:bg-[#d02b2c]`}
      >
        Sell
      </button>
      <div className="col-span-2 flex items-center gap-1.5 overflow-x-auto md:col-span-1 md:ml-1 md:overflow-visible">
        {[1, 5, 10, 25].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => setQty(String(n))}
            className="num h-9 min-w-10 shrink-0 rounded-md border border-line bg-bg px-2 text-xs text-muted transition hover:border-brand hover:text-white active:scale-95 md:h-7"
          >
            {n}
          </button>
        ))}
        {[
          ["25%", 0.25],
          ["50%", 0.5],
          ["Max", 1],
        ].map(([label, f]) => (
          <button
            key={label}
            type="button"
            disabled={maxBuy === null}
            onClick={() => setPct(f as number)}
            className="num h-9 min-w-10 shrink-0 rounded-md border border-line bg-bg px-2 text-xs text-muted transition hover:border-brand hover:text-white active:scale-95 disabled:opacity-40 md:h-7"
          >
            {label}
          </button>
        ))}
      </div>
      {symbol && px !== undefined && (
        <div className="num col-span-2 hidden flex-wrap items-center gap-x-3 text-[11px] text-muted md:col-span-1 md:flex">
          <span>
            Owned <span className="text-white">{owned}</span>
          </span>
          {maxBuy !== null && (
            <span>
              Max buy <span className="text-white">{maxBuy}</span>
            </span>
          )}
          {overCash && <span className="text-down">Exceeds cash</span>}
          {!overCash && overOwned && <span className="text-accent">More than owned</span>}
        </div>
      )}
      {(msg || est !== null) && (
        <div className="col-span-2 flex min-w-0 items-center gap-3 text-xs md:col-span-1 md:ml-2">
          {est !== null && (
            <span className="num text-muted">
              Est. {symbol} <span className="text-white">{fmtUsd(est)}</span>
            </span>
          )}
          {overCash && <span className="text-down md:hidden">Exceeds cash</span>}
          {msg && (
            <span
              data-testid="trade-message"
              role={msg.ok ? "status" : "alert"}
              className={`pop-in truncate rounded px-2 py-1 ${
                msg.ok ? "bg-up/10 text-up" : "bg-down/10 text-down"
              }`}
            >
              {msg.text}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
