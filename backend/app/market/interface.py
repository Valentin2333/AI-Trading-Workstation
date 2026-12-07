from __future__ import annotations

from abc import ABC, abstractmethod


class MarketDataSource(ABC):

    @abstractmethod
    async def start(self, tickers: list[str]) -> None:
        ...

    @abstractmethod
    async def stop(self) -> None:
        ...

    @abstractmethod
    async def add_ticker(self, ticker: str) -> None:
        ...

    @abstractmethod
    async def remove_ticker(self, ticker: str) -> None:
        ...

    @abstractmethod
    def get_tickers(self) -> list[str]:
        ...
