import type { Point, PriceFrame } from "./types";

/** Per-ticker price history accumulated from the stream since page load. */
export type History = Record<string, Point[]>;

export const MAX_POINTS = 1000;

/**
 * Merge one SSE snapshot frame. Frames carry every ticker, including unchanged
 * ones, so a point is only added when that ticker's timestamp moved.
 * Chart times are whole seconds; ticks within the same second replace the last point.
 */
export function applyFrame(
  prices: PriceFrame,
  history: History,
  frame: PriceFrame,
): { prices: PriceFrame; history: History } {
  const nextPrices: PriceFrame = { ...prices };
  let nextHistory: History | null = null;

  for (const [ticker, u] of Object.entries(frame)) {
    if (!u || typeof u.price !== "number") continue;
    const prev = prices[ticker];
    nextPrices[ticker] = u;
    if (prev && prev.timestamp === u.timestamp) continue;

    nextHistory ??= { ...history };
    const series = nextHistory[ticker] ?? [];
    const time = Math.floor(u.timestamp);
    const last = series[series.length - 1];
    let updated: Point[];
    if (last && time <= last.time) {
      updated = series.slice();
      updated[updated.length - 1] = { time: last.time, value: u.price };
    } else {
      updated = [...series, { time, value: u.price }];
      if (updated.length > MAX_POINTS) updated = updated.slice(-MAX_POINTS);
    }
    nextHistory[ticker] = updated;
  }

  return { prices: nextPrices, history: nextHistory ?? history };
}
