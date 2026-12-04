from fastapi import APIRouter
from pydantic import BaseModel
from .assistant import assist, review_listing
from .schemas import AssistantRequest
router=APIRouter()
class Draft(BaseModel):
    draft:dict
@router.post("/review")
def review(payload:Draft):
    return review_listing(payload.draft)

@router.post('/chat')
async def chat(payload: AssistantRequest):
    return await assist(payload)
