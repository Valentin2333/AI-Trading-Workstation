import type { ChatMessage, ChatResponse, Portfolio, Snapshot, TradeRequest } from "./types";

/**
 * Demo mode runs the whole backend in the browser (see ./demo), for static
 * hosting such as Vercel where the FastAPI server isn't available.
 */
export const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO === "1";

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = DEMO_MODE
    ? await (await import("./demo")).demoFetch(path, init)
    : await fetch(path, init);
  let body: unknown = null;
  try {
    body = await res.json();
  } catch {}
  if (!res.ok) {
    const b = body as { error?: unknown; detail?: unknown } | null;
    const detail = b?.error ?? b?.detail;
    const msg =
      typeof detail === "string"
        ? detail
        : Array.isArray(detail) && detail[0]?.msg
          ? String(detail[0].msg)
          : `Request failed (${res.status})`;
    throw new Error(msg);
  }
  return body as T;
}

const send = (method: string, body?: unknown): RequestInit => ({
  method,
  headers: { "Content-Type": "application/json" },
  ...(body === undefined ? {} : { body: JSON.stringify(body) }),
});

type Tickers = { tickers: { ticker: string }[] };
const toTickers = (r: Tickers) => r.tickers.map((t) => t.ticker);

export const api = {
  portfolio: () => request<Portfolio>("/api/portfolio"),
  history: async () =>
    (await request<{ snapshots: Snapshot[] }>("/api/portfolio/history")).snapshots,
  trade: (t: TradeRequest) => request<unknown>("/api/portfolio/trade", send("POST", t)),
  watchlist: async () => toTickers(await request<Tickers>("/api/watchlist")),
  addTicker: async (ticker: string) =>
    toTickers(await request<Tickers>("/api/watchlist", send("POST", { ticker }))),
  removeTicker: async (ticker: string) =>
    toTickers(
      await request<Tickers>(`/api/watchlist/${encodeURIComponent(ticker)}`, send("DELETE")),
    ),
  chat: (message: string) => request<ChatResponse>("/api/chat", send("POST", { message })),
  chatHistory: async () =>
    (await request<{ messages: ChatMessage[] }>("/api/chat/history")).messages,
};
