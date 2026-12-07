import { expect, test } from "@playwright/test";
import { openApp } from "./helpers";

test("add and remove a ticker", async ({ page }) => {
  await openApp(page);
  await page.getByTestId("watchlist-add-input").fill("pypl");
  await page.getByTestId("watchlist-add-btn").click();
  await expect(page.getByTestId("watchlist-row-PYPL")).toBeVisible();
  await expect(page.getByTestId("price-PYPL")).toHaveText(/\d/, { timeout: 15_000 });

  await page.reload();
  await expect(page.getByTestId("watchlist-row-PYPL")).toBeVisible();

  await page.getByTestId("watchlist-remove-PYPL").click();
  await expect(page.getByTestId("watchlist-row-PYPL")).toHaveCount(0);
  await page.reload();
  await expect(page.getByTestId("watchlist-row-AAPL")).toBeVisible();
  await expect(page.getByTestId("watchlist-row-PYPL")).toHaveCount(0);
});

test("invalid ticker is not added", async ({ page }) => {
  await openApp(page);
  const before = await page.locator('[data-testid^="watchlist-row-"]').count();
  await page.getByTestId("watchlist-add-input").fill("12$$");
  await page.getByTestId("watchlist-add-btn").click();
  await page.waitForTimeout(800);
  expect(await page.locator('[data-testid^="watchlist-row-"]').count()).toBe(before);
});

test("removing a held ticker keeps the position priced", async ({ page, request }) => {
  await openApp(page);
  await request.post("/api/portfolio/trade", {
    data: { ticker: "NFLX", quantity: 1, side: "buy" },
  });
  await page.reload();
  await expect(page.getByTestId("positions-row-NFLX")).toBeVisible();
  await page.getByTestId("watchlist-remove-NFLX").click();
  await expect(page.getByTestId("watchlist-row-NFLX")).toHaveCount(0);
  const p = await (await request.get("/api/portfolio")).json();
  const pos = p.positions.find((x: { ticker: string }) => x.ticker === "NFLX");
  expect(pos.current_price).toBeGreaterThan(0);
  await request.post("/api/portfolio/trade", {
    data: { ticker: "NFLX", quantity: 1, side: "sell" },
  });
  await request.post("/api/watchlist", { data: { ticker: "NFLX" } });
});
