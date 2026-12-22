"""
Tests for conversational assistant (Gemini failure fallback, Tamil responses, chips).
"""

import pytest
from app.services.chat import chat_assistant
from app.models import ChatRequest, ChatContext

def test_canned_fallback_on_no_api_key():
    req = ChatRequest(
        session_id="test_chat",
        message="Is there a cheaper way to reach Tidel Park from Chromepet?",
        language="en"
    )
    res = chat_assistant.process_message(req)
    assert res.text
    assert "Chromepet" in res.text or "Tidel Park" in res.text or "MTC" in res.text
    assert res.meta.sample is True

def test_tamil_response():
    req = ChatRequest(
        session_id="test_ta",
        message="தாம்பரம் முதல் கிண்டி வரை குறைந்த கட்டண வழி எது?",
        language="ta"
    )
    res = chat_assistant.process_message(req)
    # Tamil Unicode block \u0B80-\u0BFF
    import re
    assert re.search(r"[\u0B80-\u0BFF]", res.text) is not None

def test_explain_ward_chat():
    req = ChatRequest(
        session_id="test_ward",
        message="Why is Ward 160 red?",
        language="en"
    )
    res = chat_assistant.process_message(req)
    assert "160" in res.text or "Alandur" in res.text
    assert res.wardCard is not None or res.card == "ward"

