import asyncio
from unittest.mock import AsyncMock, MagicMock

from app.market.cache import PriceCache
from app.market.stream import _generate_events


async def test_heartbeat_ping_when_idle():
    cache = PriceCache()
    request = MagicMock()
    request.client.host = "test"
    request.is_disconnected = AsyncMock(return_value=False)
    gen = _generate_events(cache, request, interval=0.01, heartbeat=0.05)
    assert (await gen.__anext__()).startswith("retry:")
    frame = await asyncio.wait_for(gen.__anext__(), timeout=2)
    assert frame == ": ping\n\n"
    await gen.aclose()
