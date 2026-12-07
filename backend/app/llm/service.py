from __future__ import annotations

import inspect
import logging
import os
from typing import Any

from .client import call_llm
from .mock import mock_response
from .parsing import parse_llm_output
from .prompt import HISTORY_LIMIT, build_messages, format_context
from .schemas import ChatResponse, LLMResponse

log = logging.getLogger(__name__)

FALLBACK_MESSAGE = "Sorry, I couldn't process that"


def _db():
    from app import db

    return db


def _trading():
    from app.services import trading

    return trading


def _price(ticker: str) -> float | None:
    from app.services import state

    return state.get_cache().get_price(ticker)


def _get(obj: Any, key: str) -> Any:
    return obj[key] if isinstance(obj, dict) else getattr(obj, key)


def _mock_enabled() -> bool:
    return os.environ.get("LLM_MOCK", "").strip().lower() in ("1", "true", "yes")


def _build_context() -> str:
    portfolio = _trading().get_portfolio()
    watchlist = [{"ticker": t, "price": _price(t)} for t in _db().list_watchlist()]
    return format_context(
        cash=portfolio["cash_balance"],
        total_value=portfolio["total_value"],
        positions=portfolio["positions"],
        watchlist=watchlist,
    )


def _load_history() -> list[dict[str, str]]:
    rows = _db().list_chat_messages(HISTORY_LIMIT)
    return [{"role": _get(r, "role"), "content": _get(r, "content")} for r in rows][-HISTORY_LIMIT:]


async def _execute(parsed: LLMResponse) -> list[dict[str, Any]]:
    trading = _trading()
    actions: list[dict[str, Any]] = []
    for t in parsed.trades:
        ticker = t.ticker.strip().upper()
        action: dict[str, Any] = {
            "type": "trade",
            "ticker": ticker,
            "side": t.side,
            "quantity": t.quantity,
        }
        try:
            result = trading.execute_trade(ticker, t.side, t.quantity)
            trade = result.get("trade") if isinstance(result, dict) else None
            if trade is not None:
                action["price"] = _get(trade, "price")
            action["status"] = "ok"
        except Exception as exc:
            action["status"] = "error"
            action["error"] = str(exc)
        actions.append(action)
    for w in parsed.watchlist_changes:
        ticker = w.ticker.strip().upper()
        action = {"type": "watchlist", "ticker": ticker, "action": w.action}
        try:
            fn = trading.watchlist_add if w.action == "add" else trading.watchlist_remove
            result = fn(ticker)
            if inspect.isawaitable(result):
                await result
            action["status"] = "ok"
        except Exception as exc:
            action["status"] = "error"
            action["error"] = str(exc)
        actions.append(action)
    return actions


async def handle_chat(message: str) -> ChatResponse:
    db = _db()
    history = _load_history()
    db.add_chat_message("user", message, None)

    parsed: LLMResponse | None = None
    try:
        if _mock_enabled():
            parsed = mock_response(message)
        else:
            messages = build_messages(_build_context(), history, message)
            parsed = parse_llm_output(await call_llm(messages))
    except Exception:
        log.exception("LLM call/parse failed")
        parsed = None

    if parsed is None:
        response = ChatResponse(message=FALLBACK_MESSAGE, actions=[])
    else:
        response = ChatResponse(message=parsed.message, actions=await _execute(parsed))

    db.add_chat_message("assistant", response.message, response.actions or None)
    return response
