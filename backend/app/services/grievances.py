"""
Grievance service for NammaRoute.
Manages citizen grievances, masking, re-bucketing, and statistical aggregation.
"""

import os
import re
import json
import uuid
from datetime import datetime
from typing import Dict, List, Optional
from app.config import settings
from app.models import GrievanceCreate, GrievanceResponse, MetaInfo

class GrievanceService:
    def __init__(self):
        self.file_path = os.path.join(settings.DATA_DIR, "grievances_clean.json")
        self.load()

    def load(self):
        if os.path.exists(self.file_path):
            with open(self.file_path, "r", encoding="utf-8") as f:
                self.records = json.load(f)
        else:
            self.records = []

    def mask_text(self, text: str) -> str:
        # Mask phones
        masked = re.sub(r"\b(?:\+?91[-.\s]?)?[6-9]\d{9}\b", "[PHONE_MASKED]", text)
        # Mask emails
        masked = re.sub(r"[a-zA-Z0-9_.+-]+@[a-zA-Z0-9-]+\.[a-zA-Z0-9-.]+", "[EMAIL_MASKED]", masked)
        # Mask personal names if prefixed
        masked = re.sub(r"(?i)\b(name\s*:\s*|mr\.?\s+|ms\.?\s+|mrs\.?\s+)([A-Za-z]+)", r"\1[NAME_MASKED]", masked)
        return masked

    def get_stats(self) -> dict:
        total = len(self.records)
        by_category: Dict[str, int] = {}
        by_status: Dict[str, int] = {}
        by_month: Dict[str, int] = {}

        for r in self.records:
            cat = r.get("category", "other")
            st = r.get("status", "Open")
            date_str = r.get("created_at", "")

            by_category[cat] = by_category.get(cat, 0) + 1
            by_status[st] = by_status.get(st, 0) + 1

            # Format e.g. "04-11-2026 11:41"
            parts = date_str.split(" ")[0].split("-")
            if len(parts) == 3:
                month_key = f"{parts[2]}-{parts[1]}"  # YYYY-MM
                by_month[month_key] = by_month.get(month_key, 0) + 1

        meta = MetaInfo(
            sources=["Chennai Mobility Grievance Report (Sep-Nov 2026)", "Support Queries DB"],
            verified=True
        )

        return {
            "totalGrievances": total,
            "byCategory": by_category,
            "byStatus": by_status,
            "byMonth": by_month,
            "meta": meta.model_dump()
        }

    def create(self, data: GrievanceCreate) -> GrievanceResponse:
        gid = str(uuid.uuid4())
        created_at = datetime.now().strftime("%d-%m-%Y %H:%M")
        masked_text = self.mask_text(data.text)

        new_entry = {
            "id": gid,
            "text": masked_text,
            "original_classification": data.category,
            "category": data.category,
            "status": "Open",
            "created_at": created_at,
            "location": data.location,
            "location_tag": "user_submitted" if data.location else None
        }

        self.records.insert(0, new_entry)
        meta = MetaInfo(sources=["Citizen Grievance Submission"], verified=True)

        return GrievanceResponse(
            id=gid,
            status="Open",
            category=data.category,
            text=masked_text,
            created_at=created_at,
            location=data.location,
            meta=meta
        )

grievance_service = GrievanceService()

