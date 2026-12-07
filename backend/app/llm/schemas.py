from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel, Field


class LLMTrade(BaseModel):
    ticker: str
    side: Literal["buy", "sell"]
    quantity: float = Field(gt=0)


class LLMWatchlistChange(BaseModel):
    ticker: str
    action: Literal["add", "remove"]


class LLMResponse(BaseModel):

    message: str
    trades: list[LLMTrade] = Field(default_factory=list)
    watchlist_changes: list[LLMWatchlistChange] = Field(default_factory=list)


class ChatResponse(BaseModel):

    message: str
    actions: list[dict[str, Any]] = Field(default_factory=list)
