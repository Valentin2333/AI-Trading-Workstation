import time

import pytest

from app.services import state, trading


def price(ticker="AAPL"):
    return state.get_cache().get_price(ticker)


def test_health(client):
    assert client.get("/api/health").json() == {"status": "ok"}


def test_initial_portfolio(client):
    p = client.get("/api/portfolio").json()
    assert p["cash_balance"] == 10000.0
    assert p["positions"] == []
    assert p["total_value"] == 10000.0


def test_watchlist_default_and_crud(client):
    tickers = [t["ticker"] for t in client.get("/api/watchlist").json()["tickers"]]
    assert len(tickers) == 10 and "AAPL" in tickers
    r = client.post("/api/watchlist", json={"ticker": "pypl"})
    assert r.status_code == 200
    assert "PYPL" in [t["ticker"] for t in r.json()["tickers"]]
    assert price("PYPL") is not None
    r = client.delete("/api/watchlist/PYPL")
    assert "PYPL" not in [t["ticker"] for t in r.json()["tickers"]]
    assert price("PYPL") is None


@pytest.mark.parametrize("bad", ["", "AAPL1", "A B", "TOOLONGTICKER1", "123"])
def test_watchlist_invalid_ticker(client, bad):
    r = client.post("/api/watchlist", json={"ticker": bad})
    assert r.status_code == 400 and "error" in r.json()


def test_buy_and_sell(client):
    p = price()
    r = client.post("/api/portfolio/trade", json={"ticker": "aapl", "quantity": 10, "side": "buy"})
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["trade"]["ticker"] == "AAPL"
    assert body["cash_balance"] == pytest.approx(10000 - 10 * body["trade"]["price"])
    assert body["position"]["quantity"] == 10
    port = client.get("/api/portfolio").json()
    assert len(port["positions"]) == 1
    assert port["positions"][0]["ticker"] == "AAPL"
    assert p is not None

    r = client.post("/api/portfolio/trade", json={"ticker": "AAPL", "quantity": 10, "side": "sell"})
    assert r.status_code == 200
    assert r.json()["position"] is None
    assert client.get("/api/portfolio").json()["positions"] == []
    trades = client.get("/api/portfolio/trades").json()["trades"]
    assert len(trades) == 2


def test_trade_errors(client):
    def post(**kw):
        return client.post("/api/portfolio/trade", json=kw)

    assert post(ticker="AAPL", quantity=1e9, side="buy").status_code == 400
    assert post(ticker="AAPL", quantity=1, side="sell").status_code == 400
    assert post(ticker="AAPL", quantity=0, side="buy").status_code == 400
    assert post(ticker="AAPL", quantity=-1, side="buy").status_code == 400
    assert post(ticker="AAPL", quantity=1.23456, side="buy").status_code == 400
    assert post(ticker="AAPL", quantity=1, side="hold").status_code == 400
    r = post(ticker="ZZZZ", quantity=1, side="buy")
    assert r.status_code == 400 and "no price available for ZZZZ" in r.json()["error"]
    assert client.post("/api/portfolio/trade", json={"ticker": "AAPL"}).status_code == 400


def test_fractional_trade(client):
    r = client.post("/api/portfolio/trade", json={"ticker": "AAPL", "quantity": 0.5, "side": "buy"})
    assert r.status_code == 200
    assert r.json()["position"]["quantity"] == 0.5


def test_held_ticker_stays_priced_after_watchlist_removal(client):
    client.post("/api/portfolio/trade", json={"ticker": "NVDA", "quantity": 1, "side": "buy"})
    client.delete("/api/watchlist/NVDA")
    assert price("NVDA") is not None
    assert "NVDA" in trading.tracked_tickers()
    pos = client.get("/api/portfolio").json()["positions"][0]
    assert pos["current_price"] == price("NVDA")


def test_history_has_startup_and_trade_snapshots(client):
    assert len(client.get("/api/portfolio/history").json()["snapshots"]) >= 1
    n = len(client.get("/api/portfolio/history").json()["snapshots"])
    client.post("/api/portfolio/trade", json={"ticker": "AAPL", "quantity": 1, "side": "buy"})
    assert len(client.get("/api/portfolio/history").json()["snapshots"]) > n


def test_snapshot_loop_records(client):
    n = len(client.get("/api/portfolio/history").json()["snapshots"])
    time.sleep(0.7)
    assert len(client.get("/api/portfolio/history").json()["snapshots"]) > n


async def test_sse_first_frame_has_open_price(client):
    import json
    from unittest.mock import AsyncMock, MagicMock

    from app.market.stream import _generate_events

    request = MagicMock()
    request.client.host = "test"
    request.is_disconnected = AsyncMock(return_value=False)
    gen = _generate_events(state.get_cache(), request, interval=0.01)
    assert (await gen.__anext__()).startswith("retry:")
    frame = await gen.__anext__()
    await gen.aclose()
    snap = json.loads(frame[len("data: "):])
    assert len(snap) == 10
    assert "open_price" in snap["AAPL"]


def test_stream_route_mounted(client):
    paths = {r.path for r in client.app.routes}
    assert "/api/stream/prices" in paths


def test_validate_quantity_unit():
    assert trading.validate_quantity("1.5") == 1.5
    with pytest.raises(ValueError):
        trading.validate_quantity(True)
    with pytest.raises(ValueError):
        trading.validate_quantity("abc")


def test_unknown_api_path_returns_json_404(client):
    r = client.get("/api/does-not-exist")
    assert r.status_code == 404
    assert r.headers["content-type"].startswith("application/json")
    assert r.json() == {"error": "not found"}


def test_spa_fallback_and_api_not_shadowed(tmp_path, monkeypatch):
    from fastapi.testclient import TestClient

    from app import db
    from app.main import create_app

    static = tmp_path / "static"
    static.mkdir()
    (static / "index.html").write_text("<html>INDEX</html>")
    (static / "404.html").write_text("<html>NOTFOUND</html>")
    monkeypatch.setenv("DB_PATH", str(tmp_path / "t.db"))
    monkeypatch.setenv("STATIC_DIR", str(static))
    with TestClient(create_app()) as c:
        r = c.get("/some/unknown/path")
        assert r.status_code == 200 and "INDEX" in r.text and "NOTFOUND" not in r.text
        assert c.get("/").status_code == 200
        assert c.get("/api/health").json() == {"status": "ok"}
        r = c.get("/api/nope")
        assert r.status_code == 404 and r.json() == {"error": "not found"}
    db.close_db()
