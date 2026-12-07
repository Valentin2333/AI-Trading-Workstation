from __future__ import annotations

from typing import Any

from fastapi import APIRouter
from pydantic import BaseModel, Field

from app.llm.service import handle_chat

router = APIRouter()

HISTORY_LIMIT = 50


class ChatRequest(BaseModel):
    message: str = Field(min_length=1)


def _get(obj: Any, key: str) -> Any:
    return obj[key] if isinstance(obj, dict) else getattr(obj, key)


@router.post("/api/chat")
async def post_chat(req: ChatRequest):
    return await handle_chat(req.message)


@router.get("/api/chat/history")
def get_history():
    from app import db

    rows = db.list_chat_messages(HISTORY_LIMIT)
    return {
        "messages": [
            {
                "role": _get(r, "role"),
                "content": _get(r, "content"),
                "actions": _get(r, "actions"),
                "created_at": _get(r, "created_at"),
            }
            for r in rows
        ]
    }
