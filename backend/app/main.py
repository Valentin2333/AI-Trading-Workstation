from __future__ import annotations

import asyncio
import logging
import os
from contextlib import asynccontextmanager, suppress
from pathlib import Path

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from starlette.exceptions import HTTPException as StarletteHTTPException

from app import db
from app.api import chat, health, portfolio, watchlist
from app.db import TradeError
from app.market import create_stream_router
from app.services import state, trading

logger = logging.getLogger(__name__)

SNAPSHOT_INTERVAL_SECONDS = 30


async def _snapshot_loop(interval: float) -> None:
    while True:
        await asyncio.sleep(interval)
        trading.snapshot_now()


@asynccontextmanager
async def lifespan(app: FastAPI):
    db.init_db()
    _, source = state.init_state()
    await source.start(trading.tracked_tickers())
    trading.snapshot_now()
    task = asyncio.create_task(
        _snapshot_loop(app.state.snapshot_interval), name="snapshot-loop"
    )
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task
        await source.stop()
        state.reset_state()


class SPAStaticFiles(StaticFiles):

    async def get_response(self, path, scope):
        try:
            response = await super().get_response(path, scope)
        except StarletteHTTPException as exc:
            if exc.status_code != 404:
                raise
            return await super().get_response("index.html", scope)
        if response.status_code == 404:
            return await super().get_response("index.html", scope)
        return response


def create_app(snapshot_interval: float = SNAPSHOT_INTERVAL_SECONDS) -> FastAPI:
    app = FastAPI(title="Tickmora", lifespan=lifespan)
    app.state.snapshot_interval = snapshot_interval

    @app.exception_handler(TradeError)
    async def _trade_error(_: Request, exc: TradeError) -> JSONResponse:
        return JSONResponse(status_code=400, content={"error": str(exc)})

    @app.exception_handler(ValueError)
    async def _value_error(_: Request, exc: ValueError) -> JSONResponse:
        return JSONResponse(status_code=400, content={"error": str(exc)})

    @app.exception_handler(RequestValidationError)
    async def _validation_error(_: Request, exc: RequestValidationError) -> JSONResponse:
        errs = exc.errors()
        msg = "; ".join(
            f"{'.'.join(str(x) for x in e.get('loc', []) if x != 'body')}: {e.get('msg')}"
            for e in errs
        )
        return JSONResponse(status_code=400, content={"error": msg or "invalid request"})

    app.include_router(health.router)
    app.include_router(portfolio.router)
    app.include_router(watchlist.router)
    app.include_router(create_stream_router(state.get_cache()))
    app.include_router(chat.router)

    @app.api_route(
        "/api/{path:path}",
        methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS", "HEAD"],
        include_in_schema=False,
    )
    async def _api_not_found(path: str) -> JSONResponse:
        return JSONResponse(status_code=404, content={"error": "not found"})

    static_dir = Path(
        os.environ.get("STATIC_DIR") or Path(__file__).resolve().parent.parent / "static"
    )
    if static_dir.is_dir():
        app.mount("/", SPAStaticFiles(directory=static_dir, html=True), name="static")
    return app


app = create_app()
