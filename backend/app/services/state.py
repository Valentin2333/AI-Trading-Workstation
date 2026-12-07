from __future__ import annotations

from app.market import MarketDataSource, PriceCache, create_market_data_source

_cache: PriceCache | None = None
_source: MarketDataSource | None = None


def init_state() -> tuple[PriceCache, MarketDataSource]:
    global _source
    cache = get_cache()
    for t in list(cache.get_all()):
        cache.remove(t)
    _source = create_market_data_source(cache)
    return cache, _source


def get_cache() -> PriceCache:
    global _cache
    if _cache is None:
        _cache = PriceCache()
    return _cache


def get_source() -> MarketDataSource:
    if _source is None:
        raise RuntimeError("Market data source not initialised (app not started)")
    return _source


def reset_state() -> None:
    global _source
    _source = None
