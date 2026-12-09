import type { Portfolio, Position, PriceFrame, PriceUpdate } from "./types";

/** % change vs the session-start price. */
export function sessionChangePct(u: PriceUpdate | undefined): number | null {
  if (!u) return null;
  const base = u.open_price;
  if (base == null || base === 0) return null;
  return ((u.price - base) / base) * 100;
}

/** Re-value positions with live streamed prices. */
export function livePositions(positions: Position[], prices: PriceFrame): Position[] {
  return positions.map((p) => {
    const cur = prices[p.ticker]?.price ?? p.current_price;
    const market_value = cur * p.quantity;
    const cost = p.avg_cost * p.quantity;
    const unrealized_pnl = market_value - cost;
    return {
      ...p,
      current_price: cur,
      market_value,
      unrealized_pnl,
      unrealized_pnl_percent: cost ? (unrealized_pnl / cost) * 100 : 0,
    };
  });
}

export function totalValue(portfolio: Portfolio | null, prices: PriceFrame): number | null {
  if (!portfolio) return null;
  return livePositions(portfolio.positions, prices).reduce(
    (s, p) => s + p.market_value,
    portfolio.cash_balance,
  );
}
