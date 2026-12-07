import { expect, test } from "@playwright/test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true });

test("mobile: no horizontal overflow and bottom tabs switch panels", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("watchlist-row-AAPL")).toBeVisible();
  const overflow = () =>
    page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.getByTestId("tab-chart").click();
  await expect(page.getByTestId("main-chart")).toBeVisible();
  await expect(page.getByTestId("watchlist")).toBeHidden();
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.getByTestId("tab-portfolio").click();
  await expect(page.getByTestId("heatmap")).toBeVisible();
  await expect(page.getByTestId("positions")).toBeVisible();
  await expect(page.getByTestId("main-chart")).toBeHidden();
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.getByTestId("tab-chat").click();
  await expect(page.getByTestId("chat-input")).toBeVisible();
  await expect(page.getByTestId("positions")).toBeHidden();
  expect(await overflow()).toBeLessThanOrEqual(0);

  await page.getByTestId("tab-watchlist").click();
  await expect(page.getByTestId("watchlist")).toBeVisible();
});
