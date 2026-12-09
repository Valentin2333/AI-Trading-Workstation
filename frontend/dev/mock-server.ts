import { createServer, type IncomingMessage, type ServerResponse } from "node:http";

const PORT = Number(process.env.PORT ?? 8000);
const SEED: Record<string, number> = {
  AAPL: 190,
  GOOGL: 175,
  MSFT: 420,
  AMZN: 180,
  TSLA: 250,
  NVDA: 900,
  META: 500,
  JPM: 195,
  V: 275,
  NFLX: 600,
};
let watchlist = Object.keys(SEED);
const prices: Record<string, any> = {};
const now = () => Date.now() / 1000;
const touch = (t: string, first = false) => {
  const prev = prices[t]?.price ?? SEED[t] ?? 100;
  const price = first ? prev : prev * (1 + (Math.random() - 0.5) * 0.004);
  prices[t] = {
    ticker: t,
    price,
    previous_price: prev,
    timestamp: now(),
    change: price - prev,
    change_percent: ((price - prev) / prev) * 100,
    direction: price > prev ? "up" : price < prev ? "down" : "flat",
    open_price: prices[t]?.open_price ?? prev,
  };
};
for (const t of watchlist) touch(t, true);

let cash = 10000;
const positions: Record<string, { quantity: number; avg_cost: number }> = {};
const snapshots: { total_value: number; recorded_at: string }[] = [];
const chat: any[] = [];

const portfolio = () => {
  const ps = Object.entries(positions).map(([ticker, p]) => {
    const cur = prices[ticker]?.price ?? p.avg_cost;
    const mv = cur * p.quantity;
    const pnl = mv - p.avg_cost * p.quantity;
    return {
      ticker,
      ...p,
      current_price: cur,
      market_value: mv,
      unrealized_pnl: pnl,
      unrealized_pnl_percent: (pnl / (p.avg_cost * p.quantity)) * 100,
    };
  });
  const total = cash + ps.reduce((s, p) => s + p.market_value, 0);
  return {
    cash_balance: cash,
    positions: ps,
    total_value: total,
    unrealized_pnl: ps.reduce((s, p) => s + p.unrealized_pnl, 0),
  };
};
const snap = () =>
  snapshots.push({ total_value: portfolio().total_value, recorded_at: new Date().toISOString() });
snap();
setInterval(snap, 30000);

function trade(ticker: string, quantity: number, side: string) {
  ticker = ticker.toUpperCase();
  const px = prices[ticker]?.price;
  if (!px) throw new Error(`no price available for ${ticker}`);
  if (!(quantity > 0)) throw new Error("quantity must be > 0");
  const pos = positions[ticker];
  if (side === "buy") {
    if (px * quantity > cash) throw new Error("insufficient cash");
    cash -= px * quantity;
    const q = (pos?.quantity ?? 0) + quantity;
    positions[ticker] = {
      quantity: q,
      avg_cost: ((pos?.avg_cost ?? 0) * (pos?.quantity ?? 0) + px * quantity) / q,
    };
  } else {
    if (!pos || pos.quantity < quantity) throw new Error("insufficient shares");
    cash += px * quantity;
    pos.quantity -= quantity;
    if (pos.quantity < 1e-9) delete positions[ticker];
  }
  snap();
  return { ticker, side, quantity, price: px };
}

const json = (res: ServerResponse, body: unknown, status = 200) => {
  res.writeHead(status, { "Content-Type": "application/json" });
  res.end(JSON.stringify(body));
};
const readBody = (req: IncomingMessage) =>
  new Promise<any>((resolve) => {
    let s = "";
    req.on("data", (c) => (s += c));
    req.on("end", () => resolve(s ? JSON.parse(s) : {}));
  });
const tickers = () => ({ tickers: watchlist.map((ticker) => ({ ticker })) });

const clients = new Set<ServerResponse>();
setInterval(() => {
  for (const t of Object.keys(prices)) if (Math.random() < 0.7) touch(t);
  const frame = `data: ${JSON.stringify(prices)}\n\n`;
  for (const c of clients) c.write(frame);
}, 500);
setInterval(() => {
  for (const c of clients) c.write(": ping\n\n");
}, 5000);

createServer(async (req, res) => {
  const url = new URL(req.url ?? "/", "http://x");
  const p = url.pathname;
  try {
    if (p === "/api/health") return json(res, { status: "ok" });
    if (p === "/api/stream/prices") {
      res.writeHead(200, { "Content-Type": "text/event-stream", "Cache-Control": "no-cache" });
      res.write(`data: ${JSON.stringify(prices)}\n\n`);
      clients.add(res);
      req.on("close", () => clients.delete(res));
      return;
    }
    if (p === "/api/portfolio" && req.method === "GET") return json(res, portfolio());
    if (p === "/api/portfolio/history") return json(res, { snapshots });
    if (p === "/api/portfolio/trade") {
      const b = await readBody(req);
      const t = trade(b.ticker, Number(b.quantity), b.side);
      return json(res, { trade: t, cash_balance: cash, position: positions[t.ticker] ?? null });
    }
    if (p === "/api/watchlist" && req.method === "GET") return json(res, tickers());
    if (p === "/api/watchlist" && req.method === "POST") {
      const t = String((await readBody(req)).ticker).toUpperCase();
      if (!/^[A-Z.]{1,10}$/.test(t)) return json(res, { error: "invalid ticker" }, 400);
      if (!watchlist.includes(t)) {
        watchlist.push(t);
        if (!prices[t]) {
          SEED[t] = 50 + Math.random() * 250;
          touch(t, true);
        }
      }
      return json(res, tickers());
    }
    if (p.startsWith("/api/watchlist/") && req.method === "DELETE") {
      const t = decodeURIComponent(p.split("/").pop() ?? "").toUpperCase();
      watchlist = watchlist.filter((x) => x !== t);
      return json(res, tickers());
    }
    if (p === "/api/chat/history") return json(res, { messages: chat });
    if (p === "/api/chat" && req.method === "POST") {
      const msg: string = (await readBody(req)).message ?? "";
      chat.push({
        role: "user",
        content: msg,
        actions: null,
        created_at: new Date().toISOString(),
      });
      const actions: any[] = [];
      if (/buy/i.test(msg)) {
        try {
          const t = trade("AAPL", 1, "buy");
          actions.push({ type: "trade", ...t, status: "ok" });
        } catch (e) {
          actions.push({
            type: "trade",
            ticker: "AAPL",
            side: "buy",
            quantity: 1,
            status: "error",
            error: (e as Error).message,
          });
        }
      }
      const add = /add (\w+)/i.exec(msg);
      if (add) {
        const t = add[1].toUpperCase();
        if (!watchlist.includes(t)) watchlist.push(t);
        if (!prices[t]) {
          SEED[t] = 100;
          touch(t, true);
        }
        actions.push({ type: "watchlist", ticker: t, action: "add", status: "ok" });
      }
      const reply = {
        message: actions.length ? "Done." : "I am the mock Tickmora assistant.",
        actions,
      };
      chat.push({
        role: "assistant",
        content: reply.message,
        actions,
        created_at: new Date().toISOString(),
      });
      return json(res, reply);
    }
    json(res, { error: "not found" }, 404);
  } catch (e) {
    json(res, { error: (e as Error).message }, 400);
  }
}).listen(PORT, () => console.log(`mock backend on http://localhost:${PORT}`));
