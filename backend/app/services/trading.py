from __future__ import annotations

import dataclasses
import logging
import re
from decimal import Decimal, InvalidOperation
from typing import Any

from app import db
from app.db import TradeError
from app.services import state

logger = logging.getLogger(__name__)

TICKER_RE = re.compile(r"^[A-Z.]{1,10}$")
VALID_SIDES = ("buy", "sell")
MAX_DECIMALS = 4

__all__ = [
    "TradeError",
    "normalize_ticker",
    "validate_quantity",
    "tracked_tickers",
    "get_portfolio",
    "execute_trade",
    "watchlist_add",
    "watchlist_remove",
    "list_watchlist",
    "list_trades",
    "snapshot_now",
    "portfolio_value",
]


def _to_dict(obj: Any) -> dict:
    if obj is None:
        return None  # type: ignore[return-value]
    if isinstance(obj, dict):
        return dict(obj)
    if dataclasses.is_dataclass(obj):
        return dataclasses.asdict(obj)
    if hasattr(obj, "_asdict"):
        return obj._asdict()
    return dict(vars(obj))


def normalize_ticker(ticker: Any) -> str:
    if not isinstance(ticker, str):
        raise ValueError("ticker must be a string")
    t = ticker.strip().upper()
    if not TICKER_RE.match(t):
        raise ValueError(f"invalid ticker '{ticker}': must match ^[A-Z.]{{1,10}}$")
    return t


def validate_quantity(quantity: Any) -> float:
    if isinstance(quantity, bool):
        raise ValueError("quantity must be a number")
    try:
        d = Decimal(str(quantity))
    except (InvalidOperation, ValueError):
        raise ValueError("quantity must be a number") from None
    if not d.is_finite():
        raise ValueError("quantity must be a finite number")
    if d <= 0:
        raise ValueError("quantity must be greater than 0")
    if d.as_tuple().exponent < -MAX_DECIMALS and d != d.quantize(Decimal(1).scaleb(-MAX_DECIMALS)):
        raise ValueError(f"quantity supports at most {MAX_DECIMALS} decimal places")
    return float(d)


def tracked_tickers() -> list[str]:
    seen: dict[str, None] = {}
    for t in db.list_watchlist():
        seen.setdefault(t, None)
    for p in db.list_positions():
        seen.setdefault(p.ticker, None)
    return list(seen)


def _position_view(p: Any) -> dict:
    price = state.get_cache().get_price(p.ticker)
    if price is None:
        price = p.avg_cost
    market_value = p.quantity * price
    cost = p.quantity * p.avg_cost
    pnl = market_value - cost
    return {
        "ticker": p.ticker,
        "quantity": p.quantity,
        "avg_cost": p.avg_cost,
        "current_price": price,
        "market_value": market_value,
        "unrealized_pnl": pnl,
        "unrealized_pnl_percent": (pnl / cost * 100) if cost else 0.0,
    }


def get_portfolio() -> dict:
    cash = db.get_cash()
    positions = [_position_view(p) for p in db.list_positions()]
    positions.sort(key=lambda x: x["ticker"])
    total = cash + sum(p["market_value"] for p in positions)
    return {
        "cash_balance": cash,
        "positions": positions,
        "total_value": total,
        "unrealized_pnl": sum(p["unrealized_pnl"] for p in positions),
    }


def portfolio_value() -> float:
    return get_portfolio()["total_value"]


def snapshot_now() -> None:
    try:
        db.record_snapshot(portfolio_value())
    except Exception:
        logger.exception("Failed to record portfolio snapshot")


def execute_trade(ticker: Any, side: Any, quantity: Any) -> dict:
    t = normalize_ticker(ticker)
    if not isinstance(side, str) or side.lower() not in VALID_SIDES:
        raise ValueError("side must be 'buy' or 'sell'")
    side = side.lower()
    qty = validate_quantity(quantity)
    price = state.get_cache().get_price(t)
    if price is None:
        raise ValueError(f"no price available for {t}")

    result = db.apply_trade(t, side, qty, price)
    snapshot_now()

    trade = {"ticker": t, "side": side, "quantity": qty, "price": price}
    raw = getattr(result, "trade", None)
    if raw is not None:
        trade = {**trade, **_to_dict(raw)}
    pos = db.get_position(t)
    return {
        "trade": trade,
        "cash_balance": db.get_cash(),
        "position": _position_view(pos) if pos else None,
    }


def list_watchlist() -> list[dict]:
    return [{"ticker": t} for t in db.list_watchlist()]


async def watchlist_add(ticker: Any) -> list[dict]:
    t = normalize_ticker(ticker)
    db.add_watchlist(t)
    source = state.get_source()
    if t not in source.get_tickers():
        await source.add_ticker(t)
    return list_watchlist()


async def watchlist_remove(ticker: Any) -> list[dict]:
    t = normalize_ticker(ticker)
    db.remove_watchlist(t)
    held = any(p.ticker == t for p in db.list_positions())
    if not held:
        await state.get_source().remove_ticker(t)
    return list_watchlist()


def list_trades(limit: int = 100) -> list[dict]:
    return [_to_dict(t) for t in db.list_trades(limit)]
