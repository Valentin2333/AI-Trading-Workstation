import { execSync } from "node:child_process";
import { expect, test } from "@playwright/test";
import { openApp } from "./helpers";

const SSE = "**/api/stream/prices";

async function priceChanges(page: import("@playwright/test").Page) {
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
}

test("idle SSE (connection open, no frames) is not red in the first seconds", async ({ page }) => {
  await page.route(SSE, async (route) => {
    await new Promise((r) => setTimeout(r, 6000));
    await route.fulfill({
      status: 200,
      headers: { "content-type": "text/event-stream", "cache-control": "no-cache" },
      body: ": ping\n\n",
    });
  });
  await page.goto("/");
  await page.waitForTimeout(4000);
  expect(await page.getByTestId("conn-status").getAttribute("data-status")).not.toBe(
    "disconnected",
  );
});

test("stream endpoint unreachable -> not green, then recovers when it returns", async ({
  page,
}) => {
  let blocked = true;
  await page.route(SSE, (route) => (blocked ? route.abort("connectionreset") : route.continue()));
  await page.goto("/");
  await expect(page.getByTestId("conn-status")).not.toHaveAttribute("data-status", "connected");
  await page.waitForTimeout(2000);
  blocked = false;
  await expect(page.getByTestId("conn-status")).toHaveAttribute("data-status", "connected", {
    timeout: 30_000,
  });
  await priceChanges(page);
});

test("finite stream ends -> EventSource retries and recovers", async ({ page }) => {
  let n = 0;
  await page.route(SSE, async (route) => {
    n++;
    if (n <= 2) {
      return route.fulfill({
        status: 200,
        headers: { "content-type": "text/event-stream" },
        body: "retry: 500\n\n: ping\n\n",
      });
    }
    return route.continue();
  });
  await page.goto("/");
  await expect(page.getByTestId("conn-status")).toHaveAttribute("data-status", "connected", {
    timeout: 20_000,
  });
  expect(n).toBeGreaterThanOrEqual(3);
  await priceChanges(page);
});

test("server restart -> dot leaves green and reconnects", async ({ page }) => {
  const name = process.env.CONTAINER;
  test.skip(!name, "set CONTAINER=<docker container name> to enable");
  await openApp(page);
  await expect(page.getByTestId("conn-status")).toHaveAttribute("data-status", "connected", {
    timeout: 10_000,
  });
  execSync(`docker restart ${name}`, { stdio: "ignore" });
  await expect(page.getByTestId("conn-status")).toHaveAttribute("data-status", "connected", {
    timeout: 60_000,
  });
  await priceChanges(page);
});
