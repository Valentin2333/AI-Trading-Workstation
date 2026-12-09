export type Side = "buy" | "sell";

export type ConnectionStatus = "connected" | "connecting" | "disconnected";

export interface PriceUpdate {
  ticker: string;
  price: number;
  previous_price: number;
  /** Unix seconds (float). */
  timestamp: number;
  change?: number;
  change_percent?: number;
  direction?: "up" | "down" | "flat";
  /** Session-start reference price. */
  open_price?: number;
}

/** One SSE frame: a snapshot map of every streamed ticker. */
export type PriceFrame = Record<string, PriceUpdate>;

/** A chart point; `time` is Unix seconds. */
export interface Point {
  time: number;
  value: number;
}

export interface Position {
  ticker: string;
  quantity: number;
  avg_cost: number;
  current_price: number;
  market_value: number;
  unrealized_pnl: number;
  unrealized_pnl_percent: number;
}

export interface Portfolio {
  cash_balance: number;
  positions: Position[];
  total_value: number;
  unrealized_pnl: number;
}

export interface Snapshot {
  total_value: number;
  recorded_at: string;
}

export interface TradeRequest {
  ticker: string;
  quantity: number;
  side: Side;
}

export interface ChatAction {
  type: "trade" | "watchlist";
  ticker: string;
  side?: Side;
  quantity?: number;
  price?: number;
  action?: "add" | "remove";
  status: "ok" | "error";
  error?: string;
}

export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
  actions?: ChatAction[] | null;
  created_at?: string;
}

export interface ChatResponse {
  message: string;
  actions: ChatAction[];
}
