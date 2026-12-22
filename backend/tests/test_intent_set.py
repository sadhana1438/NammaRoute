"""
Tests running the 60-utterance intent evaluation set.
Target >= 85% intent classification accuracy.
"""

import os
import json
import pytest
from app.config import settings
from app.services.chat import chat_assistant

def test_intent_accuracy_above_85_percent():
    intent_file = os.path.join(settings.DATA_DIR, "intent_test_set.json")
    assert os.path.exists(intent_file)

    with open(intent_file, "r", encoding="utf-8") as f:
        test_cases = json.load(f)

    assert len(test_cases) >= 60

    correct = 0
    total = len(test_cases)
    mismatches = []

    for item in test_cases:
        utterance = item["utterance"]
        expected_intent = item["intent"]
        predicted_intent, _ = chat_assistant.extract_intent(utterance)

        if predicted_intent == expected_intent:
            correct += 1
        else:
            mismatches.append({
                "utterance": utterance,
                "expected": expected_intent,
                "predicted": predicted_intent
            })

    accuracy = (correct / total) * 100.0
    print(f"\nIntent accuracy: {accuracy:.1f}% ({correct}/{total})")
    if mismatches:
        print("Mismatches:")
        for m in mismatches[:5]:
            print(f"  '{m['utterance']}' expected: {m['expected']} got: {m['predicted']}")

    assert accuracy >= 85.0, f"Accuracy {accuracy:.1f}% fell below 85% target"

