import { expect, test } from "@playwright/test";

const BUYS: [string, number][] = [
  ["AAPL", 30],
  ["TSLA", 2],
  ["JPM", 0.5],
  ["V", 1],
  ["NVDA", 5],
  ["MSFT", 3],
  ["NFLX", 0.2],
];

for (const width of [800, 1024]) {
  test(`heatmap +N more is stable and selectable at ${width}px`, async ({ page, request }) => {
    for (const [ticker, quantity] of BUYS) {
      await request.post("/api/portfolio/trade", { data: { ticker, quantity, side: "buy" } });
    }
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await expect(page.getByTestId("heatmap")).toBeVisible();
    const more = page.getByTestId("heatmap-cell-more");
    if ((await more.count()) === 0) {
      await expect(page.getByTestId("heatmap-cell-AAPL")).toBeVisible();
      return;
    }
    const rects = () =>
      page.evaluate(() =>
        [...document.querySelectorAll('[data-testid^="heatmap-cell-"]')].map((el) => {
          const r = el.getBoundingClientRect();
          return [el.getAttribute("data-testid"), r.x, r.y, r.width, r.height];
        }),
      );
    const panelHeight = () =>
      page.getByTestId("heatmap").evaluate((el) => el.getBoundingClientRect().height);
    const before = await panelHeight();
    await more.click();
    const strip = page.getByTestId("heatmap-detail");
    const chips = strip.locator('[data-testid^="heatmap-more-"]');
    await expect(chips.first()).toBeVisible();
    expect(await chips.count()).toBeGreaterThanOrEqual(2);
    const first = await rects();
    await page.waitForTimeout(500);
    const second = await rects();
    expect(second).toEqual(first);
    expect(await panelHeight()).toBe(before);
    const target = (await chips.first().getAttribute("data-testid"))?.replace("heatmap-more-", "");
    await chips.first().click();
    await expect(page.getByTestId(`heatmap-cell-${target}`)).toHaveCount(0);
    await expect(strip).toContainText(target ?? "");
  });
}
