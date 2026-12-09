from __future__ import annotations

from typing import Any

HISTORY_LIMIT = 20

SYSTEM_PROMPT = """You are Tickmora, an AI trading assistant inside a simulated trading workstation (fake money, market orders only, instant fills, no fees).

Your job:
- Analyze portfolio composition, risk concentration, and P&L.
- Suggest trades with brief reasoning.
- Execute trades when the user asks or agrees, by listing them in "trades".
- Manage the watchlist proactively via "watchlist_changes" (action "add" or "remove").
- Be concise and data-driven.

You must ALWAYS respond with a single valid JSON object and nothing else, matching:
{"message": string, "trades": [{"ticker": string, "side": "buy"|"sell", "quantity": number}], "watchlist_changes": [{"ticker": string, "action": "add"|"remove"}]}
"message" is required; "trades" and "watchlist_changes" may be empty arrays.
Only include trades the user has asked for or clearly agreed to. Trades are validated after you answer (cash, shares, price availability); failures are shown to the user separately, so do not claim a trade definitely succeeded beyond saying you are placing it."""


def format_context(
    cash: float,
    total_value: float,
    positions: list[dict[str, Any]],
    watchlist: list[dict[str, Any]],
) -> str:
    lines = [f"Cash: ${cash:,.2f}", f"Total portfolio value: ${total_value:,.2f}", "Positions:"]
    if positions:
        for p in positions:
            lines.append(
                f"- {p['ticker']}: qty {p['quantity']}, avg cost ${p['avg_cost']:.2f}, "
                f"price ${p['current_price']:.2f}, unrealized P&L ${p['unrealized_pnl']:.2f} "
                f"({p['unrealized_pnl_percent']:.2f}%)"
            )
    else:
        lines.append("- none")
    lines.append("Watchlist (live prices):")
    if watchlist:
        for w in watchlist:
            price = w.get("price")
            lines.append(f"- {w['ticker']}: {'$%.2f' % price if price is not None else 'n/a'}")
    else:
        lines.append("- empty")
    return "\n".join(lines)


def build_messages(
    context: str, history: list[dict[str, str]], user_message: str
) -> list[dict[str, str]]:
    messages = [{"role": "system", "content": SYSTEM_PROMPT}]
    messages.append({"role": "system", "content": "Current portfolio context:\n" + context})
    for m in history[-HISTORY_LIMIT:]:
        messages.append({"role": m["role"], "content": m["content"]})
    messages.append({"role": "user", "content": user_message})
    return messages
