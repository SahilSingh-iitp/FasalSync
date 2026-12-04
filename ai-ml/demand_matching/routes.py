from fastapi import APIRouter
from pydantic import BaseModel, Field, model_validator
from .demand_matcher import rank_demands_for_supply, rank_farmers_for_demand

router = APIRouter()


class DemandMatchRequest(BaseModel):
    demand: dict | None = None
    demands: list[dict] | None = None
    farmers: list[dict] = Field(default_factory=list)
    products: list[dict] | None = None

    @model_validator(mode="after")
    def has_demand_and_supply(self):
        if self.demand is None and not self.demands:
            raise ValueError("Provide demand or a non-empty demands list")
        if self.demand is not None and self.demands is not None:
            raise ValueError("Provide either demand or demands, not both")
        if self.products is not None and self.farmers:
            raise ValueError("Provide either products or farmers, not both")
        return self


@router.post("/")
def match_demand(payload: DemandMatchRequest):
    supplies = payload.products if payload.products is not None else payload.farmers
    if payload.demands is not None:
        return rank_demands_for_supply(payload.demands, supplies)
    return rank_farmers_for_demand(payload.demand, supplies)
