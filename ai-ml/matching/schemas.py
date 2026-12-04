"""Validated request contracts for the private FastAPI matching service."""

from typing import Any
from pydantic import BaseModel, Field, model_validator

from .config import MAX_CANDIDATES, MAX_RESULTS


class DemandFarmersRequest(BaseModel):
    demand: dict[str, Any]
    products: list[dict[str, Any]] = Field(max_length=MAX_CANDIDATES)
    preferences: dict[str, Any] | None = None
    limit: int = Field(default=MAX_RESULTS, ge=1, le=MAX_RESULTS)


class BuyerFarmersRequest(BaseModel):
    demands: list[dict[str, Any]] = Field(max_length=100)
    products: list[dict[str, Any]] = Field(max_length=MAX_CANDIDATES)
    limit: int = Field(default=MAX_RESULTS, ge=1, le=MAX_RESULTS)


class FarmerDemandsRequest(BaseModel):
    demands: list[dict[str, Any]] = Field(max_length=100)
    products: list[dict[str, Any]] = Field(max_length=MAX_CANDIDATES)
    preferences: dict[str, Any] | None = None
    limit: int = Field(default=MAX_RESULTS, ge=1, le=MAX_RESULTS)


class BuyerProductsRequest(BaseModel):
    products: list[dict[str, Any]] = Field(max_length=MAX_CANDIDATES)
    demands: list[dict[str, Any]] = Field(default_factory=list, max_length=100)
    preferences: dict[str, Any] | None = None
    limit: int = Field(default=MAX_RESULTS, ge=1, le=MAX_RESULTS)

    @model_validator(mode="after")
    def needs_buyer_signals(self):
        if not self.demands and not self.preferences:
            raise ValueError("Provide buyer filters/preferences or at least one demand")
        return self


class LegacyDemandMatchRequest(BaseModel):
    demand: dict[str, Any]
    farmers: list[dict[str, Any]] = Field(max_length=MAX_CANDIDATES)
    limit: int = Field(default=MAX_RESULTS, ge=1, le=MAX_RESULTS)
