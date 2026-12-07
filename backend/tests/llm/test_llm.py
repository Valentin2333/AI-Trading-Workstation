import json

import pytest

from app.llm import mock, service
from app.llm.parsing import parse_llm_output
from app.llm.prompt import HISTORY_LIMIT, build_messages


class FakeDB:
    def __init__(self, history=None):
        self.history = history or []
        self.added = []

    def list_watchlist(self):
        return ["AAPL", "MSFT"]

    def list_chat_messages(self, limit):
        self.limit = limit
        return self.history[-limit:]

    def add_chat_message(self, role, content, actions=None):
        self.added.append((role, content, actions))


class FakeTrading:
    def __init__(self, fail_tickers=()):
        self.calls = []
        self.fail = set(fail_tickers)

    def get_portfolio(self):
        return {
            "cash_balance": 10000.0,
            "total_value": 10000.0,
            "positions": [],
        }

    def execute_trade(self, ticker, side, quantity):
        self.calls.append(("trade", ticker, side, quantity))
        if ticker in self.fail:
            raise ValueError("insufficient cash")
        return {"trade": {"price": 190.0}, "cash_balance": 1.0, "position": None}

    async def watchlist_add(self, ticker):
        self.calls.append(("add", ticker))

    def watchlist_remove(self, ticker):
        self.calls.append(("remove", ticker))


@pytest.fixture
def env(monkeypatch):
    db, trading = FakeDB(), FakeTrading()
    monkeypatch.setattr(service, "_db", lambda: db)
    monkeypatch.setattr(service, "_trading", lambda: trading)
    monkeypatch.setattr(service, "_price", lambda t: 100.0)
    monkeypatch.delenv("LLM_MOCK", raising=False)
    return db, trading


def patch_llm(monkeypatch, raw):
    async def fake(messages):
        if isinstance(raw, Exception):
            raise raw
        return raw

    monkeypatch.setattr(service, "call_llm", fake)


def test_parse_valid_and_defaults():
    r = parse_llm_output('{"message": "hi"}')
    assert r.message == "hi" and r.trades == [] and r.watchlist_changes == []
    r = parse_llm_output(
        json.dumps(
            {
                "message": "ok",
                "trades": [{"ticker": "AAPL", "side": "buy", "quantity": 10}],
                "watchlist_changes": [{"ticker": "PYPL", "action": "add"}],
            }
        )
    )
    assert r.trades[0].quantity == 10 and r.watchlist_changes[0].action == "add"


def test_parse_fenced_json_and_null_lists():
    r = parse_llm_output('```json\n{"message": "x", "trades": null}\n```')
    assert r.message == "x"


@pytest.mark.parametrize(
    "raw",
    [None, "", "not json", "[1]", '{"trades": []}', '{"message": "m", "trades": [{"ticker": "A", "side": "hold", "quantity": 1}]}',
     '{"message": "m", "trades": [{"ticker": "A", "side": "buy", "quantity": -1}]}'],
)
def test_parse_invalid_raises(raw):
    with pytest.raises(ValueError):
        parse_llm_output(raw)


async def test_malformed_falls_back_without_execution(env, monkeypatch):
    db, trading = env
    patch_llm(monkeypatch, '{"message": "m", "trades": [{"ticker": "AAPL", "side": "buy", "quantity": 1}], "watchlist_changes": [{"ticker": "X"}]}')
    r = await service.handle_chat("buy aapl")
    assert r.message == "Sorry, I couldn't process that"
    assert r.actions == []
    assert trading.calls == []
    assert [a[0] for a in db.added] == ["user", "assistant"]


async def test_llm_exception_falls_back(env, monkeypatch):
    db, trading = env
    patch_llm(monkeypatch, TimeoutError())
    r = await service.handle_chat("hello")
    assert r.message == "Sorry, I couldn't process that" and r.actions == []
    assert db.added[0] == ("user", "hello", None)


async def test_trade_failure_reported_as_error_action(env, monkeypatch):
    db, trading = env
    trading.fail = {"TSLA"}
    patch_llm(
        monkeypatch,
        json.dumps(
            {
                "message": "Trading",
                "trades": [
                    {"ticker": "tsla", "side": "buy", "quantity": 1000},
                    {"ticker": "AAPL", "side": "buy", "quantity": 1},
                ],
                "watchlist_changes": [{"ticker": "pypl", "action": "add"}],
            }
        ),
    )
    r = await service.handle_chat("go")
    assert r.actions[0]["status"] == "error" and "insufficient" in r.actions[0]["error"]
    assert r.actions[0]["ticker"] == "TSLA"
    assert r.actions[1]["status"] == "ok" and r.actions[1]["price"] == 190.0
    assert r.actions[2] == {"type": "watchlist", "ticker": "PYPL", "action": "add", "status": "ok"}
    assert db.added[-1][2] == r.actions


async def test_history_limit_20(env, monkeypatch):
    db, _ = env
    db.history = [{"role": "user", "content": f"m{i}"} for i in range(50)]
    seen = {}

    async def fake(messages):
        seen["m"] = messages
        return '{"message": "ok"}'

    monkeypatch.setattr(service, "call_llm", fake)
    await service.handle_chat("new")
    assert db.limit == HISTORY_LIMIT == 20
    convo = [m for m in seen["m"] if m["role"] != "system"]
    assert len(convo) == 21 and convo[-1]["content"] == "new"
    assert "AAPL" in seen["m"][1]["content"]


def test_build_messages_truncates():
    hist = [{"role": "user", "content": str(i)} for i in range(30)]
    msgs = build_messages("ctx", hist, "q")
    assert len([m for m in msgs if m["role"] == "user"]) == 21


def test_mock_contract():
    assert mock.mock_response("please BUY stuff").trades[0].side == "buy"
    t = mock.mock_response("sell it").trades[0]
    assert (t.ticker, t.side, t.quantity) == ("AAPL", "sell", 1)
    w = mock.mock_response("add pypl").watchlist_changes[0]
    assert (w.ticker, w.action) == ("PYPL", "add")
    other = mock.mock_response("hello")
    assert other.trades == [] and other.watchlist_changes == [] and other.message


async def test_mock_mode_executes_and_skips_llm(env, monkeypatch):
    _, trading = env
    monkeypatch.setenv("LLM_MOCK", "true")
    patch_llm(monkeypatch, RuntimeError("must not be called"))
    r = await service.handle_chat("buy")
    assert trading.calls == [("trade", "AAPL", "buy", 1)]
    assert r.actions[0]["status"] == "ok"


def test_api_routes(env, monkeypatch):
    from fastapi import FastAPI
    from fastapi.testclient import TestClient

    from app.api import chat

    db, _ = env
    db.history = [{"role": "user", "content": "a", "actions": None, "created_at": "t"}]
    monkeypatch.setenv("LLM_MOCK", "true")
    import app

    monkeypatch.setattr(app, "db", db, raising=False)
    app_ = FastAPI()
    app_.include_router(chat.router)
    c = TestClient(app_)
    r = c.post("/api/chat", json={"message": "add pypl"})
    assert r.status_code == 200 and r.json()["actions"][0]["ticker"] == "PYPL"
    h = c.get("/api/chat/history").json()
    assert h["messages"][0]["content"] == "a"
