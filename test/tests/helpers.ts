import { expect, type Page } from "@playwright/test";

export const DEFAULT_TICKERS = [
  "AAPL",
  "GOOGL",
  "MSFT",
  "AMZN",
  "TSLA",
  "NVDA",
  "META",
  "JPM",
  "V",
  "NFLX",
];

export function parseMoney(text: string | null): number {
  const n = Number((text ?? "").replace(/[^0-9.-]/g, ""));
  if (Number.isNaN(n)) throw new Error(`cannot parse money from "${text}"`);
  return n;
}

export async function cash(page: Page): Promise<number> {
  return parseMoney(await page.getByTestId("cash-balance").textContent());
}

export async function openApp(page: Page) {
  await page.goto("/");
  await expect(page.getByTestId("watchlist-row-AAPL")).toBeVisible();
}

export async function trade(page: Page, side: "buy" | "sell", ticker: string, qty: string) {
  await page.getByTestId("trade-ticker").fill(ticker);
  await page.getByTestId("trade-quantity").fill(qty);
  await page.getByTestId(side === "buy" ? "trade-buy" : "trade-sell").click();
}

export async function sendChat(page: Page, text: string) {
  await page.getByTestId("chat-input").fill(text);
  await page.getByTestId("chat-send").click();
}
