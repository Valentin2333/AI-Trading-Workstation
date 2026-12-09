import sqlite3
import threading

import pytest

from app import db
from app.db import TradeError


@pytest.fixture
def path(tmp_path):
    p = str(tmp_path / "sub" / "tickmora.db")
    db.init_db(p)
    yield p
    db.close_db()


def test_seed(path):
    assert db.get_cash() == 10000.0
    assert db.list_watchlist() == db.DEFAULT_WATCHLIST
    assert db.list_positions() == []


def test_init_idempotent_preserves_state(path):
    db.set_cash(123.0)
    db.remove_watchlist("AAPL")
    db.init_db(path)
    assert db.get_cash() == 123.0
    assert "AAPL" not in db.list_watchlist()
    assert len(db.list_watchlist()) == 9


def test_emptied_watchlist_not_reseeded(path):
    for t in db.list_watchlist():
        db.remove_watchlist(t)
    db.init_db(path)
    assert db.list_watchlist() == []


def test_db_path_env(tmp_path, monkeypatch):
    p = tmp_path / "x" / "env.db"
    monkeypatch.setenv("DB_PATH", str(p))
    db.init_db()
    assert p.exists()
    db.close_db()


def test_schema_columns(path):
    c = sqlite3.connect(path)
    cols = {r[1] for r in c.execute("PRAGMA table_info(positions)")}
    assert {"id", "user_id", "ticker", "quantity", "avg_cost", "updated_at"} <= cols
    names = {r[0] for r in c.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    assert {"users_profile", "watchlist", "positions", "trades",
            "portfolio_snapshots", "chat_messages"} <= names
    c.close()


def test_watchlist_add_remove(path):
    assert db.add_watchlist("pypl") is True
    assert db.add_watchlist("PYPL") is False
    assert db.list_watchlist()[-1] == "PYPL"
    assert db.remove_watchlist("pypl") is True
    assert db.remove_watchlist("PYPL") is False


def test_buy_creates_position(path):
    r = db.apply_trade("aapl", "buy", 10, 100.0)
    assert r.cash_balance == 9000.0
    assert r.position.quantity == 10 and r.position.avg_cost == 100.0
    assert r.trade.ticker == "AAPL"
    assert db.get_cash() == 9000.0
    assert len(db.list_trades()) == 1


def test_weighted_avg_cost(path):
    db.apply_trade("AAPL", "buy", 10, 100.0)
    r = db.apply_trade("AAPL", "buy", 30, 200.0)
    assert r.position.quantity == 40
    assert r.position.avg_cost == pytest.approx(175.0)


def test_sell_keeps_avg_cost_and_credits_cash(path):
    db.apply_trade("AAPL", "buy", 10, 100.0)
    r = db.apply_trade("AAPL", "sell", 4, 150.0)
    assert r.position.quantity == 6 and r.position.avg_cost == 100.0
    assert r.cash_balance == pytest.approx(9000.0 + 600.0)


def test_sell_at_loss(path):
    db.apply_trade("AAPL", "buy", 10, 100.0)
    r = db.apply_trade("AAPL", "sell", 10, 80.0)
    assert r.cash_balance == pytest.approx(9800.0)


def test_sell_to_zero_deletes(path):
    db.apply_trade("AAPL", "buy", 10, 100.0)
    r = db.apply_trade("AAPL", "sell", 10, 100.0)
    assert r.position is None
    assert db.get_position("AAPL") is None
    assert db.list_positions() == []


def test_fractional(path):
    db.apply_trade("AAPL", "buy", 0.1, 100.0)
    db.apply_trade("AAPL", "buy", 0.2, 100.0)
    r = db.apply_trade("AAPL", "sell", 0.3, 100.0)
    assert r.position is None


def test_oversell_rejected_and_unchanged(path):
    db.apply_trade("AAPL", "buy", 5, 100.0)
    with pytest.raises(TradeError, match="insufficient shares"):
        db.apply_trade("AAPL", "sell", 5.5, 100.0)
    assert db.get_position("AAPL").quantity == 5
    assert db.get_cash() == 9500.0
    assert len(db.list_trades()) == 1


def test_sell_without_position(path):
    with pytest.raises(TradeError):
        db.apply_trade("AAPL", "sell", 1, 100.0)


def test_insufficient_cash(path):
    with pytest.raises(TradeError, match="insufficient cash"):
        db.apply_trade("AAPL", "buy", 101, 100.0)
    assert db.get_cash() == 10000.0
    assert db.list_trades() == [] and db.list_positions() == []


def test_spend_all_cash(path):
    r = db.apply_trade("AAPL", "buy", 100, 100.0)
    assert r.cash_balance == 0.0


@pytest.mark.parametrize("side,qty,price", [("hold", 1, 1), ("buy", 0, 1), ("buy", -1, 1), ("buy", 1, 0)])
def test_invalid_inputs(path, side, qty, price):
    with pytest.raises(TradeError):
        db.apply_trade("AAPL", side, qty, price)


def test_atomic_rollback_on_midtransaction_failure(path, monkeypatch):
    from app.db import database

    c = sqlite3.connect(path)
    c.execute("INSERT INTO trades VALUES ('dup','default','X','buy',1,1,'2000-01-01')")
    c.commit()
    c.close()
    monkeypatch.setattr(database, "_uuid", lambda: "dup")
    with pytest.raises(sqlite3.IntegrityError):
        db.apply_trade("AAPL", "buy", 1, 100.0)
    monkeypatch.undo()
    assert db.get_cash() == 10000.0
    assert db.list_positions() == []
    assert [t.id for t in db.list_trades()] == ["dup"]


def test_concurrent_buys_never_overspend(path):
    errors, ok = [], []

    def work():
        try:
            db.apply_trade("AAPL", "buy", 1, 100.0)
            ok.append(1)
        except TradeError:
            errors.append(1)

    threads = [threading.Thread(target=work) for _ in range(150)]
    [t.start() for t in threads]
    [t.join() for t in threads]
    assert len(ok) == 100 and len(errors) == 50
    assert db.get_cash() == 0.0
    assert db.get_position("AAPL").quantity == 100


def test_upsert_delete_position(path):
    db.upsert_position("tsla", 2, 50.0)
    db.upsert_position("TSLA", 3, 60.0)
    p = db.get_position("TSLA")
    assert (p.quantity, p.avg_cost) == (3, 60.0)
    db.delete_position("TSLA")
    assert db.get_position("TSLA") is None


def test_snapshots(path):
    for v in (1, 2, 3):
        db.record_snapshot(float(v))
    s = db.list_snapshots()
    assert [x.total_value for x in s] == [1.0, 2.0, 3.0]
    assert [x.total_value for x in db.list_snapshots(limit=2)] == [2.0, 3.0]
    c = sqlite3.connect(path)
    c.execute("INSERT INTO portfolio_snapshots VALUES ('x','default',99,'2000-01-01T00:00:00+00:00')")
    c.commit()
    c.close()
    assert 99.0 not in [x.total_value for x in db.list_snapshots()]
    assert 99.0 in [x.total_value for x in db.list_snapshots(since_hours=None)]


def test_chat_messages(path):
    db.add_chat_message("user", "hi")
    db.add_chat_message("assistant", "yo", [{"type": "trade", "ticker": "AAPL", "status": "ok"}])
    db.add_chat_message("user", "bye")
    msgs = db.list_chat_messages(2)
    assert [m.content for m in msgs] == ["yo", "bye"]
    assert msgs[0].actions == [{"type": "trade", "ticker": "AAPL", "status": "ok"}]
    assert msgs[1].actions is None
    with pytest.raises(ValueError):
        db.add_chat_message("system", "x")


def test_list_trades_recent_first(path):
    db.apply_trade("AAPL", "buy", 1, 10.0)
    db.apply_trade("MSFT", "buy", 1, 10.0)
    t = db.list_trades(limit=1)
    assert len(t) == 1 and t[0].ticker == "MSFT"
