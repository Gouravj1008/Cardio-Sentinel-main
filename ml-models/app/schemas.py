from typing import Any, Dict, List

from pydantic import BaseModel, Field


class AnalyzeRequest(BaseModel):
    recordData: Dict[str, Any] = Field(default_factory=dict)


class LongitudinalRequest(BaseModel):
    records: List[Dict[str, Any]] = Field(default_factory=list)
