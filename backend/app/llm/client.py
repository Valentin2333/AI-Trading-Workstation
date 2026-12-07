from __future__ import annotations

import asyncio

from .schemas import LLMResponse

MODEL = "openrouter/openai/gpt-oss-120b"
EXTRA_BODY = {"provider": {"order": ["cerebras"]}}
TIMEOUT_SECONDS = 30.0


def _call_sync(messages: list[dict[str, str]]) -> str | None:
    from litellm import completion

    response = completion(
        model=MODEL,
        messages=messages,
        response_format=LLMResponse,
        reasoning_effort="low",
        extra_body=EXTRA_BODY,
    )
    return response.choices[0].message.content


async def call_llm(messages: list[dict[str, str]]) -> str | None:
    return await asyncio.wait_for(asyncio.to_thread(_call_sync, messages), TIMEOUT_SECONDS)
