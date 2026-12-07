import { expect, test } from "@playwright/test";

const WIDTHS = [360, 390, 768, 820, 900, 1024, 1100, 1280, 1440, 1920];
const SHOTS = process.env.SHOTS_DIR;

type Box = { x: number; y: number; width: number; height: number };

function intersects(a: Box, b: Box) {
  return (
    a.x < b.x + b.width - 0.5 &&
    b.x < a.x + a.width - 0.5 &&
    a.y < b.y + b.height - 0.5 &&
    b.y < a.y + a.height - 0.5
  );
}

for (const width of WIDTHS) {
  test(`layout: no overlaps at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: width < 768 ? 844 : 900 });
    await page.goto("/");
    await expect(page.getByTestId("watchlist-row-AAPL")).toBeVisible();
    await expect(page.getByTestId("price-AAPL")).not.toHaveText("—");

    const rows = await page.locator('[data-testid^="watchlist-row-"]').all();
    expect(rows.length).toBeGreaterThan(0);
    for (const row of rows) {
      const id = (await row.getAttribute("data-testid"))?.replace("watchlist-row-", "") ?? "";
      const price = await page.getByTestId(`price-${id}`).boundingBox();
      const change = await page.getByTestId(`change-${id}`).boundingBox();
      const remove = await page.getByTestId(`watchlist-remove-${id}`).boundingBox();
      const rowBox = await row.boundingBox();
      expect(price && change && remove && rowBox).toBeTruthy();
      expect(intersects(price as Box, change as Box), `${id} price/change`).toBe(false);
      expect(intersects(change as Box, remove as Box), `${id} change/remove`).toBe(false);
      expect((price as Box).x).toBeGreaterThanOrEqual((rowBox as Box).x);
      expect((remove as Box).x + (remove as Box).width).toBeLessThanOrEqual(
        (rowBox as Box).x + (rowBox as Box).width + 0.5,
      );
    }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/watchlist-${width}.png` });

    if (width < 768) await page.getByTestId("tab-chart").click();
    await expect(page.getByTestId("chart-legend")).toBeVisible({ timeout: 20_000 });
    const legend = await page.getByTestId("chart-legend").boundingBox();
    const canvas = await page.getByTestId("chart-canvas").boundingBox();
    expect(intersects(legend as Box, canvas as Box)).toBe(false);
    const chips = await page.getByRole("tab", { name: /^(LIVE|1m|5m|ALL)$/ }).all();
    for (const chip of chips) {
      const c = await chip.boundingBox();
      expect(intersects(legend as Box, c as Box)).toBe(false);
    }
    if (SHOTS) await page.screenshot({ path: `${SHOTS}/chart-${width}.png` });
  });
}
