"""Backward-compatible single-candidate matching entry point."""

from .engine import recommend_candidate


def score_candidate(demand: dict, farmer: dict):
    result = recommend_candidate(demand, farmer, "farmer")
    if result is None:
        return None
    return {
        "score": result["match_score"],
        "match_score": result["match_score"],
        "reasons": result["explanation"]["reasons"],
        "limitations": result["explanation"]["limitations"],
        "criterion_scores": result["criterion_scores"],
        "availability": result["availability"],
        "distance_km": result["distance_km"],
    }
