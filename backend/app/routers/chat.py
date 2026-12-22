"""
Chat assistant router.
POST /api/chat
"""

from fastapi import APIRouter
from app.models import ChatRequest, ChatResponse
from app.services.chat import chat_assistant

router = APIRouter(prefix="/api/chat", tags=["chat"])

@router.post("", response_model=ChatResponse)
def handle_chat(req: ChatRequest):
    return chat_assistant.process_message(req)

