from __future__ import annotations

import json

from pydantic import ValidationError

from .schemas import LLMResponse


def _strip_fences(text: str) -> str:
    text = text.strip()
    if text.startswith("```"):
        text = text.split("\n", 1)[1] if "\n" in text else ""
        if text.rstrip().endswith("```"):
            text = text.rstrip()[:-3]
    return text.strip()


def parse_llm_output(raw: str | None) -> LLMResponse:
    if not raw or not raw.strip():
        raise ValueError("empty LLM output")
    try:
        data = json.loads(_strip_fences(raw))
    except json.JSONDecodeError as exc:
        raise ValueError(f"invalid JSON: {exc}") from exc
    if not isinstance(data, dict):
        raise ValueError("LLM output is not a JSON object")
    for key in ("trades", "watchlist_changes"):
        if data.get(key) is None:
            data.pop(key, None)
    try:
        return LLMResponse.model_validate(data)
    except ValidationError as exc:
        raise ValueError(f"schema mismatch: {exc}") from exc
