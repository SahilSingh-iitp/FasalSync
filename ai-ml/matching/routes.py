from fastapi import APIRouter

from .engine import rank_buyer_products, rank_demands_for_supply, rank_farmers_for_demand
from .matcher import score_candidate
from .schemas import BuyerFarmersRequest, BuyerProductsRequest, DemandFarmersRequest, FarmerDemandsRequest, LegacyDemandMatchRequest

router = APIRouter()


@router.post("/", summary="Legacy single-demand match route")
def legacy_match(payload: LegacyDemandMatchRequest):
    results = []
    for farmer in payload.farmers:
        scored = score_candidate(payload.demand, farmer)
        if scored is not None:
            results.append({"farmer_id": farmer.get("farmer_id"), **scored})
    return sorted(results, key=lambda item: item["score"], reverse=True)[:payload.limit]


@router.post("/demand/farmers", summary="Recommend farmers for a buyer demand")
def recommend_farmers(payload: DemandFarmersRequest):
    return rank_farmers_for_demand(
        payload.demand, payload.products, payload.preferences, limit=payload.limit,
    )


@router.post("/buyer/farmers", summary="Recommend farmers for a buyer's open demands")
def recommend_farmers_for_buyer(payload: BuyerFarmersRequest):
    return [
        {
            "demand_id": demand.get("id", demand.get("demand_id")),
            "recommendations": rank_farmers_for_demand(demand, payload.products, limit=payload.limit),
        }
        for demand in payload.demands
    ]


@router.post("/farmer/demands", summary="Recommend buyer demands for farmer listings")
def recommend_demands(payload: FarmerDemandsRequest):
    return rank_demands_for_supply(
        payload.demands, payload.products, payload.preferences, limit=payload.limit,
    )


@router.post("/buyer/products", summary="Recommend listings for buyer requirements")
def recommend_products(payload: BuyerProductsRequest):
    return rank_buyer_products(
        payload.demands, payload.preferences, payload.products, limit=payload.limit,
    )
