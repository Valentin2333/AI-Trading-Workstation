from __future__ import annotations

import re

from .schemas import LLMResponse, LLMTrade, LLMWatchlistChange

_ADD_RE = re.compile(r"\badd\s+\$?([A-Za-z.]{1,10})\b", re.IGNORECASE)


def mock_response(message: str) -> LLMResponse:
    lowered = message.lower()
    if "buy" in lowered:
        return LLMResponse(
            message="Mock: buying 1 share of AAPL.",
            trades=[LLMTrade(ticker="AAPL", side="buy", quantity=1)],
        )
    if "sell" in lowered:
        return LLMResponse(
            message="Mock: selling 1 share of AAPL.",
            trades=[LLMTrade(ticker="AAPL", side="sell", quantity=1)],
        )
    m = _ADD_RE.search(message)
    if m:
        ticker = m.group(1).upper()
        return LLMResponse(
            message=f"Mock: adding {ticker} to your watchlist.",
            watchlist_changes=[LLMWatchlistChange(ticker=ticker, action="add")],
        )
    return LLMResponse(message="Mock: I'm Tickmora, your AI trading assistant. How can I help?")
