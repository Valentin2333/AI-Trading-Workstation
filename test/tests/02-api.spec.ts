import { expect, test } from "@playwright/test";

test.describe("API", () => {
  test("health", async ({ request }) => {
    const r = await request.get("/api/health");
    expect(r.status()).toBe(200);
    expect(await r.json()).toEqual({ status: "ok" });
  });

  test("portfolio shape", async ({ request }) => {
    const r = await request.get("/api/portfolio");
    expect(r.status()).toBe(200);
    const p = await r.json();
    expect(p).toHaveProperty("cash_balance");
    expect(Array.isArray(p.positions)).toBe(true);
    expect(p).toHaveProperty("total_value");
    expect(p).toHaveProperty("unrealized_pnl");
  });

  test("watchlist returns tickers only", async ({ request }) => {
    const w = await (await request.get("/api/watchlist")).json();
    expect(w.tickers.length).toBeGreaterThanOrEqual(10);
    expect(w.tickers[0]).toHaveProperty("ticker");
  });

  test("trade validation errors are 400 {error}", async ({ request }) => {
    const bad = [
      { ticker: "AAPL", quantity: 0, side: "buy" },
      { ticker: "AAPL", quantity: -1, side: "buy" },
      { ticker: "AAPL", quantity: 1, side: "hold" },
      { ticker: "AAPL", quantity: 1.23456, side: "buy" },
      { ticker: "123", quantity: 1, side: "buy" },
      { ticker: "ZZZNOPRICE", quantity: 1, side: "buy" },
      { ticker: "AAPL", quantity: 1e9, side: "buy" },
      { ticker: "AAPL", quantity: 1e9, side: "sell" },
    ];
    for (const body of bad) {
      const r = await request.post("/api/portfolio/trade", { data: body });
      expect(r.status(), JSON.stringify(body)).toBe(400);
      const j = await r.json();
      expect(typeof j.error, JSON.stringify(body)).toBe("string");
    }
  });

  test("trade success shape and snapshot recorded", async ({ request }) => {
    const before = (await (await request.get("/api/portfolio/history")).json()).snapshots.length;
    const r = await request.post("/api/portfolio/trade", {
      data: { ticker: "aapl", quantity: 0.5, side: "buy" },
    });
    expect(r.status()).toBe(200);
    const j = await r.json();
    expect(j).toHaveProperty("trade");
    expect(j).toHaveProperty("cash_balance");
    expect(j.position.ticker).toBe("AAPL");
    const after = (await (await request.get("/api/portfolio/history")).json()).snapshots.length;
    expect(after).toBeGreaterThan(before);
    const sell = await request.post("/api/portfolio/trade", {
      data: { ticker: "AAPL", quantity: 0.5, side: "sell" },
    });
    expect(sell.status()).toBe(200);
    expect((await sell.json()).position).toBeNull();
    const tr = await (await request.get("/api/portfolio/trades")).json();
    expect(tr.trades.length).toBeGreaterThanOrEqual(2);
  });

  test("watchlist add/remove, invalid ticker rejected", async ({ request }) => {
    const add = await request.post("/api/watchlist", { data: { ticker: "apitst" } });
    expect(add.status()).toBe(200);
    expect((await add.json()).tickers.map((t: { ticker: string }) => t.ticker)).toContain("APITST");
    const bad = await request.post("/api/watchlist", { data: { ticker: "bad ticker!" } });
    expect(bad.status()).toBe(400);
    const del = await request.delete("/api/watchlist/APITST");
    expect(del.status()).toBe(200);
    expect((await del.json()).tickers.map((t: { ticker: string }) => t.ticker)).not.toContain(
      "APITST",
    );
  });

  test("chat endpoints mounted", async ({ request }) => {
    const h = await request.get("/api/chat/history");
    expect(h.status()).toBe(200);
    const r = await request.post("/api/chat", { data: { message: "hello there" } });
    expect(r.status()).toBe(200);
    const j = await r.json();
    expect(typeof j.message).toBe("string");
    expect(j.actions).toEqual([]);
  });

  test("SSE: frame format, open_price, retry hint", async ({ baseURL }) => {
    test.setTimeout(30_000);
    const ctrl = new AbortController();
    const res = await fetch(`${baseURL}/api/stream/prices`, { signal: ctrl.signal });
    expect(res.headers.get("content-type")).toContain("text/event-stream");
    const reader = res.body?.getReader();
    if (!reader) throw new Error("no body");
    const dec = new TextDecoder();
    let buf = "";
    const deadline = Date.now() + 12_000;
    while (Date.now() < deadline && !buf.includes('data: {"AAPL"')) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value);
    }
    ctrl.abort();
    const line = buf.split("\n").find((l) => l.startsWith("data:"));
    expect(line).toBeTruthy();
    const frame = JSON.parse((line as string).slice(5));
    expect(Object.keys(frame).length).toBeGreaterThanOrEqual(10);
    const a = frame.AAPL;
    for (const k of [
      "ticker",
      "price",
      "previous_price",
      "timestamp",
      "change",
      "change_percent",
      "direction",
      "open_price",
    ]) {
      expect(a, `missing ${k}`).toHaveProperty(k);
    }
    expect(["up", "down", "flat"]).toContain(a.direction);
    expect(buf).toContain("retry:");
  });

  test("static routing: index served, unknown API 404, unknown path", async ({ request }) => {
    const root = await request.get("/");
    expect(root.status()).toBe(200);
    expect(root.headers()["content-type"]).toContain("text/html");
    const unknown = await request.get("/some/unknown/path");
    expect(unknown.status(), "unknown non-API path should serve index.html (TEAM.md)").toBe(200);
  });

  test("unknown /api path returns a JSON 404, not the HTML 404 page", async ({ request }) => {
    const r = await request.get("/api/does-not-exist");
    expect(r.status()).toBe(404);
    expect(r.headers()["content-type"] ?? "").toContain("json");
  });
});
