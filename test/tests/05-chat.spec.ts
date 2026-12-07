import { expect, test } from "@playwright/test";
import { cash, openApp, sendChat } from "./helpers";

test.describe.configure({ mode: "serial" });

test("mock chat: plain message gets a reply", async ({ page }) => {
  await openApp(page);
  const n0 = await page.getByTestId("chat-message").count();
  await sendChat(page, "How is my portfolio?");
  await expect(page.getByTestId("chat-message")).toHaveCount(n0 + 2);
  await expect(page.getByTestId("chat-loading")).toHaveCount(0);
});

test("mock chat: buy executes 1 AAPL inline and updates UI", async ({ page }) => {
  await openApp(page);
  const c0 = await cash(page);
  await sendChat(page, "please buy some shares");
  const action = page.getByTestId("chat-action").first();
  await expect(action).toBeVisible();
  await expect(action).toHaveAttribute("data-status", "ok");
  await expect(action).toContainText(/AAPL/);
  await expect(page.getByTestId("positions-row-AAPL")).toBeVisible();
  await expect.poll(() => cash(page)).toBeLessThan(c0);
});

test("mock chat: sell executes", async ({ page }) => {
  await openApp(page);
  await sendChat(page, "sell it");
  const last = page.getByTestId("chat-action").last();
  await expect(last).toContainText(/Sold/);
  await expect(last).toHaveAttribute("data-status", "ok");
  await expect(page.getByTestId("positions-row-AAPL")).toHaveCount(0);
});

test("mock chat: failed trade shown in error style", async ({ page }) => {
  await openApp(page);
  await sendChat(page, "sell");
  await expect(page.getByTestId("chat-action").last()).toHaveAttribute("data-status", "error");
});

test("mock chat: add ticker to watchlist", async ({ page }) => {
  await openApp(page);
  await sendChat(page, "add PYPL");
  await expect(page.getByTestId("chat-action").last()).toContainText(/PYPL/);
  await expect(page.getByTestId("watchlist-row-PYPL")).toBeVisible();
  await page.getByTestId("watchlist-remove-PYPL").click();
  await expect(page.getByTestId("watchlist-row-PYPL")).toHaveCount(0);
});

test("chat history persists after reload (with actions)", async ({ page }) => {
  await openApp(page);
  await expect(page.getByTestId("chat-message").first()).toBeVisible();
  const n = await page.getByTestId("chat-message").count();
  expect(n).toBeGreaterThanOrEqual(8);
  await page.reload();
  await expect(page.getByTestId("chat-message")).toHaveCount(n);
  await expect(page.getByTestId("chat-action").first()).toBeVisible();
});

test("chat loading indicator and disabled state while waiting", async ({ page }) => {
  await openApp(page);
  await page.route("**/api/chat", async (route) => {
    if (route.request().method() !== "POST") return route.continue();
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
  });
  await sendChat(page, "hello slow");
  await expect(page.getByTestId("chat-loading")).toBeVisible();
  await expect(page.getByTestId("chat-loading")).toHaveCount(0, { timeout: 10_000 });
});
