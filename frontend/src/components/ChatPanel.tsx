"use client";

import { type FormEvent, useEffect, useRef, useState } from "react";
import { api } from "@/lib/api";
import { fmtQty, fmtSignedUsd, fmtUsd, pnlClass } from "@/lib/format";
import type { ChatAction, ChatMessage } from "@/lib/types";

export function describeAction(a: ChatAction): string {
  if (a.type === "trade") {
    const verb = a.side === "sell" ? "Sold" : "Bought";
    const base = `${verb} ${a.quantity != null ? fmtQty(a.quantity) : ""} ${a.ticker}`.replace(
      /\s+/g,
      " ",
    );
    return a.status === "ok"
      ? `${base}${a.price != null ? ` @ $${a.price.toFixed(2)}` : ""}`
      : `Trade failed: ${a.side ?? ""} ${a.quantity ?? ""} ${a.ticker} — ${a.error ?? "error"}`.replace(
          /\s+/g,
          " ",
        );
  }
  const verb = a.action === "remove" ? "Removed" : "Added";
  const prep = a.action === "remove" ? "from" : "to";
  return a.status === "ok"
    ? `${verb} ${a.ticker} ${prep} watchlist`
    : `Watchlist ${a.action ?? "change"} failed: ${a.ticker} — ${a.error ?? "error"}`;
}

const PROMPTS = [
  "Analyze my portfolio risk",
  "Buy 5 NVDA",
  "What is my biggest loser?",
  "Add PYPL to watchlist",
];

function Actions({ actions }: { actions?: ChatAction[] | null }) {
  if (!actions?.length) return null;
  return (
    <ul className="mt-2 flex flex-col gap-1.5">
      {actions.map((a, i) => (
        <li
          // biome-ignore lint/suspicious/noArrayIndexKey: static list per message
          key={i}
          data-testid="chat-action"
          data-status={a.status}
          className={`flex items-start gap-1.5 rounded-md border px-2 py-1 text-[11px] leading-snug ${
            a.status === "ok"
              ? "border-up/40 bg-up/10 text-up"
              : "border-down/40 bg-down/10 text-down"
          }`}
        >
          <span aria-hidden className="mt-px font-bold">
            {a.status === "ok" ? "✓" : "!"}
          </span>
          <span className="min-w-0 wrap-break-word">{describeAction(a)}</span>
        </li>
      ))}
    </ul>
  );
}

export function ChatPanel({
  onActions,
  mobileActive = true,
  slideOpen = true,
  onClose,
  context,
}: {
  context?: { cash: number | null; positions: number; pnl: number | null };
  onActions: () => void;
  mobileActive?: boolean;
  slideOpen?: boolean;
  onClose?: () => void;
}) {
  const [open, setOpen] = useState(true);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    api
      .chatHistory()
      .then((m) => alive && setMessages((cur) => (cur.length ? cur : m)))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: scroll on new content
  useEffect(() => {
    endRef.current?.scrollIntoView?.({ block: "end" });
  }, [messages, loading]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  async function send(raw: string) {
    const text = raw.trim();
    if (!text || loading) return;
    setInput("");
    setMessages((m) => [...m, { role: "user", content: text }]);
    setLoading(true);
    try {
      const res = await api.chat(text);
      setMessages((m) => [...m, { role: "assistant", content: res.message, actions: res.actions }]);
      if (res.actions?.length) onActions();
    } catch (err) {
      setMessages((m) => [
        ...m,
        { role: "assistant", content: `Error: ${(err as Error).message}`, actions: [] },
      ]);
    } finally {
      setLoading(false);
    }
  }

  const shell = [
    "flex min-h-0 flex-col border-line bg-panel",
    mobileActive ? "flex-1" : "hidden",
    "md:fixed md:inset-y-0 md:right-0 md:z-50 md:flex md:w-104 md:max-w-full md:border-l md:shadow-[-12px_0_32px_rgba(0,0,0,0.5)] md:transition-transform md:duration-300",
    slideOpen ? "md:translate-x-0" : "md:invisible md:translate-x-full",
    "xl:visible xl:static xl:z-auto xl:translate-x-0 xl:shrink-0 xl:rounded-lg xl:border xl:shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] xl:transition-[width]",
    open ? "xl:w-96 2xl:w-104" : "xl:w-11",
  ].join(" ");

  return (
    <aside data-testid="chat-panel" className={shell}>
      <header className="flex h-9 shrink-0 items-center justify-between gap-2 border-b border-line bg-linear-to-b from-white/4 to-transparent px-3 pt-safe md:pt-0">
        <h2
          className={`items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-accent ${
            open ? "flex" : "flex xl:hidden"
          }`}
        >
          <span aria-hidden className="h-3 w-0.5 rounded-full bg-accent" />
          Tickmora AI
          <span className="rounded-full bg-purple/30 px-1.5 py-px text-[9px] tracking-wider text-white">
            LIVE
          </span>
        </h2>
        <button
          type="button"
          data-testid="chat-toggle"
          aria-label={open ? "Collapse chat" : "Expand chat"}
          onClick={() => setOpen((o) => !o)}
          className="hidden size-7 place-items-center rounded-md text-sm text-muted transition hover:bg-white/10 hover:text-white xl:grid"
        >
          {open ? "»" : "«"}
        </button>
        {onClose && (
          <button
            type="button"
            data-testid="chat-close"
            aria-label="Close chat"
            onClick={onClose}
            className="hidden size-9 place-items-center rounded-md text-lg text-muted transition hover:bg-white/10 hover:text-white md:grid xl:hidden"
          >
            ×
          </button>
        )}
      </header>
      <div className={`${open ? "flex" : "flex xl:hidden"} min-h-0 flex-1 flex-col`}>
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain p-3 text-[13px] md:text-xs">
          {messages.length === 0 && !loading && (
            <div className="flex flex-col items-center gap-3 px-4 py-8 text-center">
              <div className="grid size-12 place-items-center rounded-full bg-purple/25 text-xl">
                ✦
              </div>
              <p className="text-muted">
                Ask about your portfolio, or tell me to buy, sell or manage your watchlist.
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {PROMPTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    data-testid="chat-prompt"
                    onClick={() => void send(p)}
                    className="min-h-9 rounded-full border border-line bg-raised px-3 py-1.5 text-xs text-[#d0d7de] transition hover:border-brand hover:text-white active:scale-95"
                  >
                    {p}
                  </button>
                ))}
              </div>
            </div>
          )}
          {messages.map((m, i) => (
            <div
              // biome-ignore lint/suspicious/noArrayIndexKey: append-only list
              key={i}
              data-testid="chat-message"
              data-role={m.role}
              className={`pop-in max-w-[88%] px-3 py-2 leading-relaxed ${
                m.role === "user"
                  ? "ml-auto rounded-2xl rounded-br-sm bg-brand/25 text-white ring-1 ring-brand/30"
                  : "mr-auto rounded-2xl rounded-bl-sm border border-line bg-raised text-[#d0d7de]"
              }`}
            >
              <div className="whitespace-pre-wrap wrap-break-word">{m.content}</div>
              <Actions actions={m.actions} />
            </div>
          ))}
          {loading && (
            <div
              data-testid="chat-loading"
              role="status"
              aria-label="Assistant is thinking"
              className="mr-auto flex w-fit gap-1 rounded-2xl rounded-bl-sm border border-line bg-raised px-3 py-3"
            >
              <span className="size-1.5 animate-bounce rounded-full bg-accent" />
              <span className="size-1.5 animate-bounce rounded-full bg-accent [animation-delay:150ms]" />
              <span className="size-1.5 animate-bounce rounded-full bg-accent [animation-delay:300ms]" />
            </div>
          )}
          <div ref={endRef} />
        </div>
        {context && (
          <div
            data-testid="chat-context"
            className="num flex shrink-0 flex-wrap gap-x-3 border-t border-line bg-bg/60 px-3 py-1 text-[10px] text-muted"
          >
            <span>Cash {fmtUsd(context.cash)}</span>
            <span>{context.positions} positions</span>
            <span className={pnlClass(context.pnl)}>P&L {fmtSignedUsd(context.pnl)}</span>
          </div>
        )}
        <form
          onSubmit={onSubmit}
          className="flex shrink-0 gap-2 border-t border-line bg-panel p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:pb-2"
        >
          <input
            data-testid="chat-input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Message Tickmora…"
            aria-label="Message Tickmora"
            className="h-11 min-w-0 flex-1 rounded-full border border-line bg-bg px-4 text-base text-white outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-2 focus:ring-brand/30 md:h-9 md:text-xs"
          />
          <button
            type="submit"
            data-testid="chat-send"
            disabled={loading}
            className="h-11 rounded-full bg-purple px-5 text-sm font-semibold text-white transition hover:brightness-125 active:scale-95 disabled:opacity-50 md:h-9 md:text-xs"
          >
            Send
          </button>
        </form>
        <p className="shrink-0 px-3 pb-1.5 text-center text-[9px] text-muted/70">
          Simulated trading only. Not financial advice.
        </p>
      </div>
    </aside>
  );
}
