from fastapi import APIRouter
from pydantic import BaseModel
from .matcher import score_candidate
router=APIRouter()
class MatchRequest(BaseModel):
    demand:dict
    farmers:list[dict]
@router.post("/")
def match(payload:MatchRequest):
    results=[]
    for farmer in payload.farmers:
        scored=score_candidate(payload.demand,farmer)
        if scored is not None:
            results.append({"farmer_id":farmer.get("farmer_id"),**scored})
    return sorted(results,key=lambda x:x["score"],reverse=True)
