import { expect, test } from "@playwright/test";
import { DEFAULT_TICKERS, openApp, parseMoney } from "./helpers";

test.describe("fresh start", () => {
  test("default watchlist, $10,000 cash, streaming prices, green dot", async ({ page }) => {
    await openApp(page);
    for (const t of DEFAULT_TICKERS) {
      await expect(page.getByTestId(`watchlist-row-${t}`)).toBeVisible();
      await expect(page.getByTestId(`price-${t}`)).toHaveText(/\d/);
    }
    await expect(page.getByTestId("cash-balance")).toHaveText(/\$10,000\.00/);
    await expect(page.getByTestId("total-value")).toHaveText(/\$10,000\.00/);
    await expect(page.getByTestId("conn-status")).toHaveAttribute("data-status", "connected", {
      timeout: 10_000,
    });
  });

  test("prices actually change over time", async ({ page }) => {
    await openApp(page);
    const el = page.getByTestId("price-AAPL");
    const seen = new Set<string>();
    await expect
      .poll(
        async () => {
          seen.add((await el.textContent()) ?? "");
          return seen.size;
        },
        { timeout: 20_000, intervals: [300] },
      )
      .toBeGreaterThan(1);
  });

  test("empty states with no positions", async ({ page }) => {
    await openApp(page);
    await expect(page.getByTestId("heatmap")).toContainText("No positions yet");
    await expect(page.getByTestId("positions")).toContainText("No positions yet");
  });

  test("P&L chart has the startup snapshot", async ({ page, request }) => {
    const h = await (await request.get("/api/portfolio/history")).json();
    expect(h.snapshots.length).toBeGreaterThanOrEqual(1);
    await openApp(page);
    await expect(page.getByTestId("pnl-chart")).not.toContainText("No history yet");
    await expect(page.getByTestId("pnl-chart").locator("canvas").first()).toBeVisible();
  });

  test("main chart renders for the selected ticker", async ({ page }) => {
    await openApp(page);
    await page.getByTestId("watchlist-row-MSFT").click();
    await expect(page.getByTestId("main-chart")).toContainText("MSFT");
    await expect(page.getByTestId("main-chart").locator("canvas").first()).toBeVisible();
  });

  test("starting total value equals cash parse", async ({ page }) => {
    await openApp(page);
    expect(parseMoney(await page.getByTestId("total-value").textContent())).toBe(10000);
  });
});
