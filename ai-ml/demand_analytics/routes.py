from fastapi import APIRouter
from pydantic import BaseModel
from .analytics import summarise_demands
router=APIRouter()
class AnalyticsRequest(BaseModel):
    records:list[dict]
@router.post("/summary")
def summary(payload:AnalyticsRequest):
    return summarise_demands(payload.records)
