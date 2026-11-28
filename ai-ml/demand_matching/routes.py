from fastapi import APIRouter
from pydantic import BaseModel
from .demand_matcher import rank_farmers_for_demand
router=APIRouter()
class DemandMatchRequest(BaseModel):
    demand:dict
    farmers:list[dict]
@router.post("/")
def match_demand(payload:DemandMatchRequest):
    return rank_farmers_for_demand(payload.demand,payload.farmers)
