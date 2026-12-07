from fastapi import APIRouter
from pydantic import BaseModel

from app.services import trading

router = APIRouter(prefix="/api/watchlist", tags=["watchlist"])


class WatchlistAdd(BaseModel):
    ticker: str


@router.get("")
async def get_watchlist() -> dict:
    return {"tickers": trading.list_watchlist()}


@router.post("")
async def add_ticker(body: WatchlistAdd) -> dict:
    return {"tickers": await trading.watchlist_add(body.ticker)}


@router.delete("/{ticker}")
async def remove_ticker(ticker: str) -> dict:
    return {"tickers": await trading.watchlist_remove(ticker)}
