from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel

from app import db
from app.services import trading

router = APIRouter(prefix="/api/portfolio", tags=["portfolio"])


class TradeRequest(BaseModel):
    ticker: str
    quantity: Any
    side: str


@router.get("")
async def get_portfolio() -> dict:
    return trading.get_portfolio()


@router.post("/trade")
async def post_trade(body: TradeRequest) -> dict:
    return trading.execute_trade(body.ticker, body.side, body.quantity)


@router.get("/history")
async def history() -> dict:
    snaps = db.list_snapshots(limit=500, since_hours=24)
    return {
        "snapshots": [
            {"total_value": s.total_value, "recorded_at": s.recorded_at} for s in snaps
        ]
    }


@router.get("/trades")
async def trades() -> dict:
    return {"trades": trading.list_trades(100)}
