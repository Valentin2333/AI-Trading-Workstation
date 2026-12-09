from __future__ import annotations

import json
import os
import sqlite3
import threading
import uuid
from dataclasses import asdict, dataclass
from datetime import UTC, datetime, timedelta
from pathlib import Path

from . import DEFAULT_CASH, DEFAULT_USER, DEFAULT_WATCHLIST, EPSILON

_SCHEMA_PATH = Path(__file__).with_name("schema.sql")
_BACKEND_DIR = Path(__file__).resolve().parents[2]
_DEFAULT_DB_PATH = _BACKEND_DIR.parent / "db" / "tickmora.db"

_lock = threading.RLock()
_conn: sqlite3.Connection | None = None


class TradeError(Exception):

    def __init__(self, message: str):
        super().__init__(message)
        self.message = message


@dataclass(frozen=True)
class Position:
    ticker: str
    quantity: float
    avg_cost: float
    updated_at: str

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass(frozen=True)
class Trade:
    id: str
    ticker: str
    side: str
    quantity: float
    price: float
    executed_at: str

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass(frozen=True)
class ChatMessage:
    id: str
    role: str
    content: str
    actions: list | None
    created_at: str

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass(frozen=True)
class Snapshot:
    total_value: float
    recorded_at: str

    def to_dict(self) -> dict:
        return asdict(self)


@dataclass(frozen=True)
class TradeResult:
    trade: Trade
    cash_balance: float
    position: Position | None

    def to_dict(self) -> dict:
        return {
            "trade": self.trade.to_dict(),
            "cash_balance": self.cash_balance,
            "position": self.position.to_dict() if self.position else None,
        }


def _now() -> str:
    return datetime.now(UTC).isoformat()


def _uuid() -> str:
    return str(uuid.uuid4())


def _norm(ticker: str) -> str:
    return ticker.strip().upper()


def _resolve_path(path: str | None) -> str:
    if path or os.environ.get("DB_PATH"):
        return path or os.environ["DB_PATH"]
    # Vercel Functions only allow writes under /tmp (ephemeral, per instance).
    if os.environ.get("VERCEL"):
        return "/tmp/tickmora.db"
    return str(_DEFAULT_DB_PATH)


def init_db(path: str | None = None) -> None:
    global _conn
    db_path = _resolve_path(path)
    with _lock:
        if _conn is not None:
            _conn.close()
            _conn = None
        Path(db_path).parent.mkdir(parents=True, exist_ok=True)
        conn = sqlite3.connect(db_path, check_same_thread=False, isolation_level=None)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL")
        conn.execute("PRAGMA busy_timeout=5000")
        conn.executescript(_SCHEMA_PATH.read_text(encoding="utf-8"))
        now = _now()
        conn.execute("BEGIN IMMEDIATE")
        try:
            created = conn.execute(
                "INSERT OR IGNORE INTO users_profile (id, cash_balance, created_at) VALUES (?, ?, ?)",
                (DEFAULT_USER, DEFAULT_CASH, now),
            ).rowcount > 0
            if created:
                for t in DEFAULT_WATCHLIST:
                    conn.execute(
                        "INSERT OR IGNORE INTO watchlist (id, user_id, ticker, added_at) VALUES (?, ?, ?, ?)",
                        (_uuid(), DEFAULT_USER, t, now),
                    )
            conn.execute("COMMIT")
        except BaseException:
            conn.execute("ROLLBACK")
            conn.close()
            raise
        _conn = conn


def close_db() -> None:
    global _conn
    with _lock:
        if _conn is not None:
            _conn.close()
            _conn = None


def _c() -> sqlite3.Connection:
    if _conn is None:
        init_db()
    assert _conn is not None
    return _conn


def _pos(row: sqlite3.Row | None) -> Position | None:
    if row is None:
        return None
    return Position(row["ticker"], row["quantity"], row["avg_cost"], row["updated_at"])


def _trade(row: sqlite3.Row) -> Trade:
    return Trade(row["id"], row["ticker"], row["side"], row["quantity"], row["price"], row["executed_at"])


def get_cash() -> float:
    with _lock:
        row = _c().execute("SELECT cash_balance FROM users_profile WHERE id = ?", (DEFAULT_USER,)).fetchone()
        return float(row["cash_balance"])


def set_cash(v: float) -> None:
    with _lock:
        _c().execute("UPDATE users_profile SET cash_balance = ? WHERE id = ?", (float(v), DEFAULT_USER))


def list_watchlist() -> list[str]:
    with _lock:
        rows = _c().execute(
            "SELECT ticker FROM watchlist WHERE user_id = ? ORDER BY added_at, rowid", (DEFAULT_USER,)
        ).fetchall()
        return [r["ticker"] for r in rows]


def add_watchlist(ticker: str) -> bool:
    with _lock:
        cur = _c().execute(
            "INSERT OR IGNORE INTO watchlist (id, user_id, ticker, added_at) VALUES (?, ?, ?, ?)",
            (_uuid(), DEFAULT_USER, _norm(ticker), _now()),
        )
        return cur.rowcount > 0


def remove_watchlist(ticker: str) -> bool:
    with _lock:
        cur = _c().execute(
            "DELETE FROM watchlist WHERE user_id = ? AND ticker = ?", (DEFAULT_USER, _norm(ticker))
        )
        return cur.rowcount > 0


def list_positions() -> list[Position]:
    with _lock:
        rows = _c().execute(
            "SELECT * FROM positions WHERE user_id = ? ORDER BY ticker", (DEFAULT_USER,)
        ).fetchall()
        return [_pos(r) for r in rows]  # type: ignore[misc]


def get_position(ticker: str) -> Position | None:
    with _lock:
        return _pos(
            _c().execute(
                "SELECT * FROM positions WHERE user_id = ? AND ticker = ?", (DEFAULT_USER, _norm(ticker))
            ).fetchone()
        )


def _upsert_position(conn: sqlite3.Connection, ticker: str, quantity: float, avg_cost: float) -> None:
    conn.execute(
        "INSERT INTO positions (id, user_id, ticker, quantity, avg_cost, updated_at) "
        "VALUES (?, ?, ?, ?, ?, ?) "
        "ON CONFLICT (user_id, ticker) DO UPDATE SET quantity = excluded.quantity, "
        "avg_cost = excluded.avg_cost, updated_at = excluded.updated_at",
        (_uuid(), DEFAULT_USER, ticker, quantity, avg_cost, _now()),
    )


def upsert_position(ticker: str, quantity: float, avg_cost: float) -> None:
    with _lock:
        _upsert_position(_c(), _norm(ticker), quantity, avg_cost)


def delete_position(ticker: str) -> None:
    with _lock:
        _c().execute("DELETE FROM positions WHERE user_id = ? AND ticker = ?", (DEFAULT_USER, _norm(ticker)))


def apply_trade(ticker: str, side: str, quantity: float, price: float) -> TradeResult:
    ticker = _norm(ticker)
    side = side.strip().lower() if isinstance(side, str) else side
    if side not in ("buy", "sell"):
        raise TradeError("side must be 'buy' or 'sell'")
    if not quantity > 0:
        raise TradeError("quantity must be greater than 0")
    if not price > 0:
        raise TradeError(f"invalid price for {ticker}")

    with _lock:
        conn = _c()
        conn.execute("BEGIN IMMEDIATE")
        try:
            cash = float(
                conn.execute("SELECT cash_balance FROM users_profile WHERE id = ?", (DEFAULT_USER,)).fetchone()[0]
            )
            row = conn.execute(
                "SELECT * FROM positions WHERE user_id = ? AND ticker = ?", (DEFAULT_USER, ticker)
            ).fetchone()
            held = row["quantity"] if row else 0.0
            cost = quantity * price

            if side == "buy":
                if cost > cash + EPSILON:
                    raise TradeError(
                        f"insufficient cash: need ${cost:,.2f}, have ${cash:,.2f}"
                    )
                new_cash = 0.0 if abs(cash - cost) < EPSILON else cash - cost
                new_qty = held + quantity
                old_cost = row["avg_cost"] if row else 0.0
                new_avg = (held * old_cost + quantity * price) / new_qty
                _upsert_position(conn, ticker, new_qty, new_avg)
            else:
                if quantity > held + EPSILON:
                    raise TradeError(
                        f"insufficient shares: trying to sell {quantity:g} {ticker}, hold {held:g}"
                    )
                new_cash = cash + cost
                new_qty = held - quantity
                if new_qty < EPSILON:
                    conn.execute(
                        "DELETE FROM positions WHERE user_id = ? AND ticker = ?", (DEFAULT_USER, ticker)
                    )
                else:
                    _upsert_position(conn, ticker, new_qty, row["avg_cost"])

            conn.execute("UPDATE users_profile SET cash_balance = ? WHERE id = ?", (new_cash, DEFAULT_USER))
            trade = Trade(_uuid(), ticker, side, quantity, price, _now())
            conn.execute(
                "INSERT INTO trades (id, user_id, ticker, side, quantity, price, executed_at) "
                "VALUES (?, ?, ?, ?, ?, ?, ?)",
                (trade.id, DEFAULT_USER, ticker, side, quantity, price, trade.executed_at),
            )
            position = _pos(
                conn.execute(
                    "SELECT * FROM positions WHERE user_id = ? AND ticker = ?", (DEFAULT_USER, ticker)
                ).fetchone()
            )
            conn.execute("COMMIT")
        except BaseException:
            conn.execute("ROLLBACK")
            raise
        return TradeResult(trade, new_cash, position)


def list_trades(limit: int = 100) -> list[Trade]:
    with _lock:
        rows = _c().execute(
            "SELECT * FROM trades WHERE user_id = ? ORDER BY executed_at DESC, rowid DESC LIMIT ?",
            (DEFAULT_USER, limit),
        ).fetchall()
        return [_trade(r) for r in rows]


def record_snapshot(total_value: float) -> None:
    with _lock:
        _c().execute(
            "INSERT INTO portfolio_snapshots (id, user_id, total_value, recorded_at) VALUES (?, ?, ?, ?)",
            (_uuid(), DEFAULT_USER, float(total_value), _now()),
        )


def list_snapshots(limit: int = 500, since_hours: float | None = 24) -> list[Snapshot]:
    with _lock:
        sql = "SELECT total_value, recorded_at FROM portfolio_snapshots WHERE user_id = ?"
        params: list = [DEFAULT_USER]
        if since_hours is not None:
            sql += " AND recorded_at >= ?"
            params.append((datetime.now(UTC) - timedelta(hours=since_hours)).isoformat())
        sql += " ORDER BY recorded_at DESC, rowid DESC LIMIT ?"
        params.append(limit)
        rows = _c().execute(sql, params).fetchall()
        return [Snapshot(r["total_value"], r["recorded_at"]) for r in reversed(rows)]


def add_chat_message(role: str, content: str, actions: list | None = None) -> ChatMessage:
    if role not in ("user", "assistant"):
        raise ValueError("role must be 'user' or 'assistant'")
    msg = ChatMessage(_uuid(), role, content, actions, _now())
    with _lock:
        _c().execute(
            "INSERT INTO chat_messages (id, user_id, role, content, actions, created_at) "
            "VALUES (?, ?, ?, ?, ?, ?)",
            (msg.id, DEFAULT_USER, role, content,
             json.dumps(actions) if actions is not None else None, msg.created_at),
        )
    return msg


def list_chat_messages(limit: int = 50) -> list[ChatMessage]:
    with _lock:
        rows = _c().execute(
            "SELECT * FROM chat_messages WHERE user_id = ? ORDER BY created_at DESC, rowid DESC LIMIT ?",
            (DEFAULT_USER, limit),
        ).fetchall()
        return [
            ChatMessage(r["id"], r["role"], r["content"],
                        json.loads(r["actions"]) if r["actions"] else None, r["created_at"])
            for r in reversed(rows)
        ]
