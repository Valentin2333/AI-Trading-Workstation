/**
 * In-browser demo backend. Implements the same /api/* contract as the FastAPI
 * server — market simulator, portfolio, watchlist and a rule-based assistant —
 * so the static export can run on its own (e.g. on Vercel). State persists in
 * localStorage, so it survives reloads.
 */
import { fmtPct, fmtQty, fmtUsd } from "./format";
import type { ChatAction, ChatMessage, PriceFrame, PriceUpdate, Side, Snapshot } from "./types";

const STORE_KEY = "tickmora-demo-v1";
const TICK_MS = 500;
const SNAPSHOT_MS = 30_000;
const START_CASH = 10_000;
const TICKER_RE = /^[A-Z.]{1,10}$/;

const SEED: Record<string, number> = {
  AAPL: 190,
  GOOGL: 175,
  MSFT: 420,
  AMZN: 185,
  TSLA: 250,
  NVDA: 880,
  META: 500,
  JPM: 195,
  V: 275,
  NFLX: 600,
};
const TECH = new Set(["AAPL", "GOOGL", "MSFT", "AMZN", "NVDA", "META", "NFLX", "TSLA"]);
const VOL: Record<string, number> = {
  TSLA: 2.2,
  NVDA: 1.8,
  NFLX: 1.4,
  META: 1.3,
  JPM: 0.7,
  V: 0.6,
};

interface Stored {
  cash: number;
  watchlist: string[];
  positions: Record<string, { quantity: number; avg_cost: number }>;
  snapshots: Snapshot[];
  chat: ChatMessage[];
  lastPrices: Record<string, number>;
}

const fresh = (): Stored => ({
  cash: START_CASH,
  watchlist: Object.keys(SEED),
  positions: {},
  snapshots: [],
  chat: [],
  lastPrices: {},
});

function load(): Stored {
  try {
    const raw = globalThis.localStorage?.getItem(STORE_KEY);
    if (raw) return { ...fresh(), ...(JSON.parse(raw) as Partial<Stored>) };
  } catch {}
  return fresh();
}

class Engine {
  s: Stored = load();
  prices: PriceFrame = {};
  private listeners = new Set<(f: PriceFrame) => void>();
  private timers: ReturnType<typeof setInterval>[] = [];

  constructor() {
    for (const t of this.tracked()) this.ensurePrice(t);
    this.snapshot();
    this.timers.push(setInterval(() => this.tick(), TICK_MS));
    this.timers.push(setInterval(() => this.snapshot(), SNAPSHOT_MS));
  }

  private save() {
    try {
      for (const [t, u] of Object.entries(this.prices)) this.s.lastPrices[t] = u.price;
      globalThis.localStorage?.setItem(STORE_KEY, JSON.stringify(this.s));
    } catch {}
  }

  /** Watchlist ∪ open positions, so held tickers keep a price. */
  tracked(): string[] {
    return [...new Set([...this.s.watchlist, ...Object.keys(this.s.positions)])];
  }

  ensurePrice(t: string) {
    if (this.prices[t]) return;
    const p = this.s.lastPrices[t] ?? SEED[t] ?? Math.round((50 + Math.random() * 250) * 100) / 100;
    this.prices[t] = {
      ticker: t,
      price: p,
      previous_price: p,
      timestamp: Date.now() / 1000,
      change: 0,
      change_percent: 0,
      direction: "flat",
      open_price: p,
    };
  }

  private tick() {
    const market = gauss() * 0.0006;
    const tech = gauss() * 0.0005;
    const now = Date.now() / 1000;
    for (const t of this.tracked()) {
      this.ensurePrice(t);
      if (Math.random() > 0.75) continue; // not every ticker trades every tick
      const prev = this.prices[t];
      const vol = VOL[t] ?? 1;
      let r = (market + (TECH.has(t) ? tech : 0) + gauss() * 0.0008) * vol;
      if (Math.random() < 0.0008)
        r += (Math.random() < 0.5 ? -1 : 1) * (0.02 + Math.random() * 0.03);
      const price = Math.max(0.01, prev.price * Math.exp(r));
      this.prices[t] = {
        ...prev,
        price,
        previous_price: prev.price,
        timestamp: now,
        change: price - prev.price,
        change_percent: ((price - prev.price) / prev.price) * 100,
        direction: price > prev.price ? "up" : price < prev.price ? "down" : "flat",
      };
    }
    this.emit();
  }

  frame(): PriceFrame {
    const f: PriceFrame = {};
    for (const t of this.tracked()) if (this.prices[t]) f[t] = this.prices[t];
    return f;
  }

  private emit() {
    const f = this.frame();
    for (const l of this.listeners) l(f);
  }

  subscribe(fn: (f: PriceFrame) => void): () => void {
    this.listeners.add(fn);
    fn(this.frame());
    return () => this.listeners.delete(fn);
  }

  portfolio() {
    const positions = Object.entries(this.s.positions).map(([ticker, p]) => {
      const cur = this.prices[ticker]?.price ?? p.avg_cost;
      const mv = cur * p.quantity;
      const cost = p.avg_cost * p.quantity;
      return {
        ticker,
        quantity: p.quantity,
        avg_cost: p.avg_cost,
        current_price: cur,
        market_value: mv,
        unrealized_pnl: mv - cost,
        unrealized_pnl_percent: cost ? ((mv - cost) / cost) * 100 : 0,
      };
    });
    const total = this.s.cash + positions.reduce((s, p) => s + p.market_value, 0);
    return {
      cash_balance: this.s.cash,
      positions,
      total_value: total,
      unrealized_pnl: positions.reduce((s, p) => s + p.unrealized_pnl, 0),
    };
  }

  snapshot() {
    this.s.snapshots.push({
      total_value: this.portfolio().total_value,
      recorded_at: new Date().toISOString(),
    });
    if (this.s.snapshots.length > 500) this.s.snapshots = this.s.snapshots.slice(-500);
    this.save();
  }

  trade(rawTicker: string, quantity: number, side: Side) {
    const ticker = String(rawTicker ?? "")
      .trim()
      .toUpperCase();
    if (side !== "buy" && side !== "sell") throw new Error("side must be buy or sell");
    if (!(quantity > 0) || !Number.isFinite(quantity)) throw new Error("quantity must be > 0");
    quantity = Math.round(quantity * 1e4) / 1e4;
    const px = this.prices[ticker]?.price;
    if (!px) throw new Error(`no price available for ${ticker}`);
    const pos = this.s.positions[ticker];
    if (side === "buy") {
      const cost = px * quantity;
      if (cost > this.s.cash + 1e-9)
        throw new Error(`insufficient cash: need ${fmtUsd(cost)}, have ${fmtUsd(this.s.cash)}`);
      this.s.cash -= cost;
      const q = (pos?.quantity ?? 0) + quantity;
      this.s.positions[ticker] = {
        quantity: q,
        avg_cost: ((pos?.avg_cost ?? 0) * (pos?.quantity ?? 0) + cost) / q,
      };
    } else {
      const owned = pos?.quantity ?? 0;
      if (owned + 1e-9 < quantity)
        throw new Error(`insufficient shares: own ${fmtQty(owned)} ${ticker}`);
      this.s.cash += px * quantity;
      const left = owned - quantity;
      if (left < 1e-9) delete this.s.positions[ticker];
      else this.s.positions[ticker] = { ...pos, quantity: left };
    }
    this.snapshot();
    return { ticker, side, quantity, price: px, executed_at: new Date().toISOString() };
  }

  addTicker(raw: string) {
    const t = String(raw ?? "")
      .trim()
      .toUpperCase();
    if (!TICKER_RE.test(t)) throw new Error(`invalid ticker: ${raw}`);
    if (!this.s.watchlist.includes(t)) this.s.watchlist.push(t);
    this.ensurePrice(t);
    this.save();
  }

  removeTicker(raw: string) {
    const t = String(raw ?? "")
      .trim()
      .toUpperCase();
    this.s.watchlist = this.s.watchlist.filter((x) => x !== t);
    if (!this.s.positions[t]) delete this.prices[t];
    this.save();
  }

  tickers() {
    return { tickers: this.s.watchlist.map((ticker) => ({ ticker })) };
  }

  chat(message: string) {
    this.s.chat.push({ role: "user", content: message, actions: null, created_at: iso() });
    const reply = assistant(this, message);
    this.s.chat.push({
      role: "assistant",
      content: reply.message,
      actions: reply.actions,
      created_at: iso(),
    });
    if (this.s.chat.length > 50) this.s.chat = this.s.chat.slice(-50);
    this.save();
    return reply;
  }
}

const iso = () => new Date().toISOString();

function gauss(): number {
  const u = 1 - Math.random();
  const v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

// ---------- rule-based assistant ----------

const STOP = new Set([
  "TO",
  "THE",
  "MY",
  "A",
  "AN",
  "OF",
  "SHARE",
  "SHARES",
  "SOME",
  "ALL",
  "IT",
  "FROM",
  "WATCHLIST",
  "AND",
  "ME",
]);

function assistant(e: Engine, message: string): { message: string; actions: ChatAction[] } {
  const actions: ChatAction[] = [];
  const lines: string[] = [];
  const text = message.trim();

  const tradeRe =
    /\b(buy|sell)\s+(?:(\d+(?:\.\d+)?|all)\s+)?(?:shares?\s+(?:of\s+)?)?\$?([A-Za-z.]{1,10})\b/gi;
  for (const m of text.matchAll(tradeRe)) {
    const side = m[1].toLowerCase() as Side;
    const ticker = m[3].toUpperCase();
    if (STOP.has(ticker)) continue;
    let qty = m[2] && m[2].toLowerCase() !== "all" ? Number(m[2]) : 1;
    if (m[2]?.toLowerCase() === "all" && side === "sell")
      qty = e.s.positions[ticker]?.quantity ?? 0;
    try {
      if (!e.prices[ticker] && TICKER_RE.test(ticker)) e.ensurePrice(ticker);
      const t = e.trade(ticker, qty, side);
      actions.push({
        type: "trade",
        ticker,
        side,
        quantity: t.quantity,
        price: t.price,
        status: "ok",
      });
      lines.push(
        `${side === "buy" ? "Bought" : "Sold"} ${fmtQty(t.quantity)} ${ticker} at ${fmtUsd(t.price)}.`,
      );
    } catch (err) {
      const error = (err as Error).message;
      actions.push({ type: "trade", ticker, side, quantity: qty, status: "error", error });
      lines.push(`I couldn't ${side} ${ticker}: ${error}.`);
    }
  }

  const wlRe = /\b(add|watch|remove|drop|unwatch)\s+\$?([A-Za-z.]{1,10})\b/gi;
  for (const m of text.matchAll(wlRe)) {
    const verb = m[1].toLowerCase();
    const ticker = m[2].toUpperCase();
    if (STOP.has(ticker)) continue;
    const action = verb === "add" || verb === "watch" ? "add" : "remove";
    try {
      if (action === "add") e.addTicker(ticker);
      else e.removeTicker(ticker);
      actions.push({ type: "watchlist", ticker, action, status: "ok" });
      lines.push(
        action === "add"
          ? `Added ${ticker} to your watchlist.`
          : `Removed ${ticker} from your watchlist.`,
      );
    } catch (err) {
      const error = (err as Error).message;
      actions.push({ type: "watchlist", ticker, action, status: "error", error });
      lines.push(`Couldn't update the watchlist: ${error}.`);
    }
  }

  if (!actions.length) lines.push(analysis(e, text));
  return { message: lines.join("\n"), actions };
}

function analysis(e: Engine, text: string): string {
  const p = e.portfolio();
  const pos = [...p.positions].sort((a, b) => b.market_value - a.market_value);
  const lower = text.toLowerCase();

  if (!pos.length) {
    if (
      /hello|hi\b|hey|help|what can/.test(lower) ||
      !/portfolio|risk|loser|winner|position/.test(lower)
    ) {
      return `I'm Tickmora, your AI trading assistant (demo mode). You have ${fmtUsd(p.cash_balance)} in cash and no positions yet. Try "Buy 5 NVDA", "Add PYPL to watchlist" or "Analyze my portfolio risk".`;
    }
    return `You're 100% cash (${fmtUsd(p.cash_balance)}) — no market risk yet. A diversified start could be a few shares across tech (AAPL, MSFT) and financials (JPM, V). Say "Buy 3 AAPL" to begin.`;
  }

  const sortedByPct = [...pos].sort((a, b) => a.unrealized_pnl_percent - b.unrealized_pnl_percent);
  const worst = sortedByPct[0];
  const best = sortedByPct[sortedByPct.length - 1];
  if (/loser|worst|losing/.test(lower)) {
    return `Your weakest position is ${worst.ticker}: ${fmtPct(worst.unrealized_pnl_percent)} (${fmtUsd(worst.unrealized_pnl)}) on ${fmtQty(worst.quantity)} shares, avg cost ${fmtUsd(worst.avg_cost)}.`;
  }
  if (/winner|best|top/.test(lower)) {
    return `Your best performer is ${best.ticker}: ${fmtPct(best.unrealized_pnl_percent)} (${fmtUsd(best.unrealized_pnl)}).`;
  }

  const invested = p.total_value - p.cash_balance;
  const top = pos[0];
  const topW = (top.market_value / p.total_value) * 100;
  const cashW = (p.cash_balance / p.total_value) * 100;
  const techW =
    (pos.filter((x) => TECH.has(x.ticker)).reduce((s, x) => s + x.market_value, 0) /
      p.total_value) *
    100;
  const parts = [
    `Portfolio value ${fmtUsd(p.total_value)} (${fmtUsd(invested)} invested, ${cashW.toFixed(0)}% cash) across ${pos.length} position${pos.length > 1 ? "s" : ""}. Unrealized P&L ${fmtUsd(p.unrealized_pnl)}.`,
    `Largest position: ${top.ticker} at ${topW.toFixed(1)}% of the portfolio${topW > 40 ? " — that's a heavy concentration; consider trimming." : "."}`,
  ];
  if (techW > 60)
    parts.push(
      `Tech exposure is ${techW.toFixed(0)}% — these names move together, so diversifying into JPM or V would reduce correlated risk.`,
    );
  if (pos.length > 1)
    parts.push(
      `Best: ${best.ticker} ${fmtPct(best.unrealized_pnl_percent)}. Worst: ${worst.ticker} ${fmtPct(worst.unrealized_pnl_percent)}.`,
    );
  return parts.join("\n");
}

// ---------- transport shims ----------

let engine: Engine | null = null;
const getEngine = () => {
  engine ??= new Engine();
  return engine;
};

function respond(body: unknown, status = 200): Response {
  return {
    ok: status < 400,
    status,
    json: async () => body,
  } as Response;
}

export async function demoFetch(path: string, init?: RequestInit): Promise<Response> {
  const e = getEngine();
  const method = (init?.method ?? "GET").toUpperCase();
  const url = new URL(path, "http://demo");
  const p = url.pathname.replace(/\/$/, "");
  let body: Record<string, unknown> = {};
  try {
    if (typeof init?.body === "string" && init.body) body = JSON.parse(init.body);
  } catch {}
  // Feel like a network call.
  await new Promise((r) => setTimeout(r, p === "/api/chat" ? 500 + Math.random() * 500 : 40));
  try {
    if (p === "/api/health") return respond({ status: "ok", demo: true });
    if (p === "/api/portfolio" && method === "GET") return respond(e.portfolio());
    if (p === "/api/portfolio/history") return respond({ snapshots: e.s.snapshots });
    if (p === "/api/portfolio/trade" && method === "POST") {
      const t = e.trade(String(body.ticker ?? ""), Number(body.quantity), body.side as Side);
      return respond({
        trade: t,
        cash_balance: e.s.cash,
        position: e.s.positions[t.ticker] ?? null,
      });
    }
    if (p === "/api/watchlist" && method === "GET") return respond(e.tickers());
    if (p === "/api/watchlist" && method === "POST") {
      e.addTicker(String(body.ticker ?? ""));
      return respond(e.tickers());
    }
    if (p.startsWith("/api/watchlist/") && method === "DELETE") {
      e.removeTicker(decodeURIComponent(p.slice("/api/watchlist/".length)));
      return respond(e.tickers());
    }
    if (p === "/api/chat/history") return respond({ messages: e.s.chat });
    if (p === "/api/chat" && method === "POST") {
      const msg = String(body.message ?? "").trim();
      if (!msg) return respond({ error: "message is required" }, 400);
      return respond(e.chat(msg));
    }
    return respond({ error: "not found" }, 404);
  } catch (err) {
    return respond({ error: (err as Error).message }, 400);
  }
}

/** Minimal EventSource stand-in fed by the in-browser simulator. */
export class DemoEventSource {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSED = 2;
  readyState = 0;
  onopen: ((ev: Event) => void) | null = null;
  onmessage: ((ev: MessageEvent) => void) | null = null;
  onerror: ((ev: Event) => void) | null = null;
  private unsub: (() => void) | null = null;

  constructor(_url: string) {
    setTimeout(() => {
      if (this.readyState === 2) return;
      this.readyState = 1;
      this.onopen?.(new Event("open"));
      this.unsub = getEngine().subscribe((f: Record<string, PriceUpdate>) => {
        this.onmessage?.(new MessageEvent("message", { data: JSON.stringify(f) }));
      });
    }, 50);
  }

  close() {
    this.readyState = 2;
    this.unsub?.();
    this.unsub = null;
  }
}
