"""Configurable weighted scoring; unavailable signals are omitted, not guessed."""

from .config import DEFAULT_WEIGHTS, DISTANCE_SCORE_SCALE_KM
from .distance import distance_for


def criterion_scores(demand, supply, eligibility, preferences=None):
    scores = {
        "product_compatibility": eligibility["crop_score"],
        "quantity_fit": eligibility["capacity"]["fit"],
        "distance_fit": None,
        "quality_fit": eligibility["grade_score"],
        "price_fit": _price_fit(eligibility["price"], eligibility["budget"]),
        "delivery_fit": _delivery_fit(demand, supply),
        "preference_fit": _preference_fit(preferences, supply),
    }

    distance = distance_for(demand, supply)
    if distance is not None:
        scores["distance_fit"] = max(0.0, 1.0 - distance / DISTANCE_SCORE_SCALE_KM)
    return scores, distance


def weighted_score(scores, weights=None):
    weights = weights or DEFAULT_WEIGHTS
    usable = [(key, value, weights.get(key, 0)) for key, value in scores.items()
              if value is not None and weights.get(key, 0) > 0]
    total_weight = sum(weight for _, _, weight in usable)
    if total_weight <= 0:
        return None
    return round(100 * sum(value * weight for _, value, weight in usable) / total_weight, 2)


def _price_fit(price, budget):
    if price is None or budget is None:
        return None
    if budget == 0:
        return 1.0 if price == 0 else 0.0
    return max(0.0, min(1.0, 1 - price / budget))


def _delivery_fit(demand, supply):
    preferred = demand.get("delivery_preference")
    offered = supply.get("delivery_options")
    if not preferred or not isinstance(offered, list) or not offered:
        return None
    normalized = str(preferred).strip().casefold()
    return 1.0 if any(str(option).strip().casefold() == normalized for option in offered) else 0.0


def _preference_fit(preferences, supply):
    if not isinstance(preferences, dict) or not preferences:
        return None
    checks = []
    for key, field in (("preferred_crops", "crop"), ("preferred_grades", "grade"),
                       ("preferred_units", "unit"), ("preferred_locations", "location"),
                       ("preferred_farmer_ids", "farmer_id")):
        values = preferences.get(key)
        if values:
            allowed = {str(value).strip().casefold() for value in values}
            actual = str(supply.get(field, "")).strip().casefold()
            checks.append(1.0 if any(
                actual == value or actual in value or value in actual
                for value in allowed if value
            ) else 0.0)
    return sum(checks) / len(checks) if checks else None
