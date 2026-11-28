from fastapi import APIRouter
from pydantic import BaseModel
from .assistant import review_listing
router=APIRouter()
class Draft(BaseModel):
    draft:dict
@router.post("/review")
def review(payload:Draft):
    return review_listing(payload.draft)
