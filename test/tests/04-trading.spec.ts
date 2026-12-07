import { expect, test } from "@playwright/test";
import { cash, openApp, parseMoney, trade } from "./helpers";

test.describe.configure({ mode: "serial" });

test("buy then sell partially then fully", async ({ page }) => {
  await openApp(page);
  const c0 = await cash(page);

  await trade(page, "buy", "TSLA", "3");
  await expect(page.getByTestId("trade-message")).toContainText(/Bought 3 TSLA/);
  await expect(page.getByTestId("positions-row-TSLA")).toBeVisible();
  await expect(page.getByTestId("heatmap-cell-TSLA")).toBeVisible();
  await expect.poll(() => cash(page)).toBeLessThan(c0);
  const c1 = await cash(page);
  await expect(page.getByTestId("positions-row-TSLA")).toContainText("3");

  await expect(page.getByTestId("pnl-chart").locator("canvas").first()).toBeVisible();

  await trade(page, "sell", "TSLA", "1");
  await expect(page.getByTestId("trade-message")).toContainText(/Sold 1 TSLA/);
  await expect.poll(() => cash(page)).toBeGreaterThan(c1);
  await expect(page.getByTestId("positions-row-TSLA")).toBeVisible();

  await trade(page, "sell", "TSLA", "2");
  await expect(page.getByTestId("positions-row-TSLA")).toHaveCount(0);
  await expect(page.getByTestId("heatmap-cell-TSLA")).toHaveCount(0);
});

test("fractional buy and total value consistency", async ({ page }) => {
  await openApp(page);
  await trade(page, "buy", "NVDA", "0.5");
  await expect(page.getByTestId("positions-row-NVDA")).toBeVisible();
  const total = parseMoney(await page.getByTestId("total-value").textContent());
  const c = await cash(page);
  expect(total).toBeGreaterThan(c);
  await trade(page, "sell", "NVDA", "0.5");
  await expect(page.getByTestId("positions-row-NVDA")).toHaveCount(0);
});

test("heatmap colour reflects P&L class", async ({ page }) => {
  await openApp(page);
  await trade(page, "buy", "META", "1");
  const cell = page.getByTestId("heatmap-cell-META");
  await expect(cell).toBeVisible();
  await expect(cell).toHaveAttribute("data-pnl", /profit|loss/);
  await trade(page, "sell", "META", "1");
});

test("error: oversell shown", async ({ page }) => {
  await openApp(page);
  await trade(page, "sell", "JPM", "5");
  await expect(page.getByTestId("trade-message")).toBeVisible();
  await expect(page.getByTestId("trade-message")).toHaveAttribute("role", "alert");
  await expect(page.getByTestId("positions-row-JPM")).toHaveCount(0);
});

test("error: insufficient cash shown and cash unchanged", async ({ page }) => {
  await openApp(page);
  const c0 = await cash(page);
  await trade(page, "buy", "AAPL", "100000");
  await expect(page.getByTestId("trade-message")).toHaveAttribute("role", "alert");
  await expect(page.getByTestId("trade-message")).toContainText(/cash|insufficient/i);
  expect(await cash(page)).toBe(c0);
});

test("error: unknown ticker and bad quantity", async ({ page }) => {
  await openApp(page);
  await trade(page, "buy", "ZZZQ", "1");
  await expect(page.getByTestId("trade-message")).toHaveAttribute("role", "alert");
  await trade(page, "buy", "AAPL", "0");
  await expect(page.getByTestId("trade-message")).toContainText(/quantity/i);
});

test("position persists across reload", async ({ page }) => {
  await openApp(page);
  await trade(page, "buy", "V", "2");
  await expect(page.getByTestId("positions-row-V")).toBeVisible();
  await page.reload();
  await expect(page.getByTestId("positions-row-V")).toBeVisible();
  await expect(page.getByTestId("heatmap-cell-V")).toBeVisible();
  await trade(page, "sell", "V", "2");
  await expect(page.getByTestId("positions-row-V")).toHaveCount(0);
});
