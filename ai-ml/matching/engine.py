"""Stateless, advisory candidate filtering and ranking."""

from .config import DEFAULT_WEIGHTS, MAX_RESULTS
from .eligibility import check_eligibility
from .explanations import explain_match
from .quantity import convert_quantity
from .scoring import criterion_scores, weighted_score


def recommend_candidate(demand, candidate, candidate_type="product", preferences=None, weights=None):
    eligibility, rejection = check_eligibility(demand, candidate)
    if rejection:
        return None
    scores, distance_km = criterion_scores(demand, candidate, eligibility, preferences)
    score = weighted_score(scores, weights or DEFAULT_WEIGHTS)
    if score is None:
        return None
    explanation = explain_match(demand, candidate, eligibility, scores, distance_km)
    candidate_id = candidate.get("farmer_id") if candidate_type == "farmer" else candidate.get("id", candidate.get("product_id"))
    availability = {
        "available_quantity": round(eligibility["capacity"]["available"], 4),
        "unit": eligibility["capacity"]["unit"],
        "remaining_demand": round(eligibility["capacity"]["remaining"], 4),
        "can_fulfil_remaining": eligibility["capacity"]["available"] >= eligibility["capacity"]["remaining"],
        "partial_fulfilment_allowed": demand.get("allow_partial", True) is not False,
        "status": candidate.get("status", "unknown"),
        "available_until": str(candidate.get("available_until"))[:10] if candidate.get("available_until") else None,
    }
    return {
        "candidate_id": candidate_id,
        "candidate_type": candidate_type,
        "product_id": candidate.get("id", candidate.get("product_id")),
        "farmer_id": candidate.get("farmer_id"),
        "match_score": score,
        "criterion_scores": {key: round(value, 4) if value is not None else None for key, value in scores.items()},
        "explanation": explanation,
        "availability": availability,
        "distance_km": round(distance_km, 2) if distance_km is not None else None,
        "product": candidate,
    }


def rank_candidates(demand, candidates, candidate_type="product", preferences=None, weights=None, limit=MAX_RESULTS):
    ranked = []
    for candidate in candidates:
        result = recommend_candidate(demand, candidate, candidate_type, preferences, weights)
        if result is not None:
            ranked.append(result)
    return sorted(ranked, key=lambda item: (-item["match_score"], str(item.get("candidate_id") or "")))[:limit]


def rank_demands_for_supply(demands, supplies, preferences=None, weights=None, limit=MAX_RESULTS):
    recommendations = []
    for demand in demands:
        matches = rank_candidates(demand, supplies, "product", preferences, weights)
        if not matches:
            continue
        requested = max(float(demand.get("requested_quantity", demand.get("quantity", 0)))
                        - float(demand.get("accepted_quantity", 0) or 0), 0)
        total_supply = 0.0
        for candidate in matches:
            total_supply += convert_quantity(
                candidate["availability"]["available_quantity"],
                candidate["availability"]["unit"], demand.get("unit", "kg"),
            ) or 0.0
        best_match = _with_aggregate_quantity(
            matches[0], total_supply, requested, len(matches), demand.get("unit", "kg"), weights,
        )
        recommendations.append({
            "candidate_id": demand.get("id", demand.get("demand_id")),
            "candidate_type": "demand",
            "demand_id": demand.get("id", demand.get("demand_id")),
            "match_score": best_match["match_score"],
            "criterion_scores": best_match["criterion_scores"],
            "explanation": best_match["explanation"],
            "best_match": best_match,
            "matches": matches,
            "availability": {
                "farmer_supply_total": round(total_supply, 4),
                "unit": demand.get("unit", "kg"),
                "remaining_demand": requested,
                "collectively_coverable": total_supply >= requested if demand.get("allow_partial", True) else any(item["availability"]["can_fulfil_remaining"] for item in matches),
                "allocation_reserved": False,
            },
        })
    return sorted(recommendations, key=lambda item: (-item["match_score"], str(item["candidate_id"])))[:limit]


def rank_farmers_for_demand(demand, products, preferences=None, weights=None, limit=MAX_RESULTS):
    """Group matching listings by farmer, keeping their best listing visible."""
    product_matches = rank_candidates(demand, products, "farmer", preferences, weights, limit=MAX_RESULTS)
    grouped = {}
    for match in product_matches:
        farmer_id = match.get("farmer_id") or match["product"].get("farmer_id")
        if not farmer_id:
            continue
        group = grouped.setdefault(farmer_id, {"matches": [], "best_match": match, "total": 0.0})
        group["matches"].append(match)
        group["total"] += match["availability"]["available_quantity"]
        if match["match_score"] > group["best_match"]["match_score"]:
            group["best_match"] = match

    remaining = max(float(demand.get("requested_quantity", demand.get("quantity", 0)))
                    - float(demand.get("accepted_quantity", 0) or 0), 0)
    results = []
    for farmer_id, group in grouped.items():
        best = group["best_match"]
        total = group["total"]
        best = _with_aggregate_quantity(
            best, total, remaining, len(group["matches"]), demand.get("unit", "kg"), weights,
        )
        results.append({
            "candidate_id": farmer_id,
            "candidate_type": "farmer",
            "farmer_id": farmer_id,
            "product_id": best["product_id"],
            "match_score": best["match_score"],
            "criterion_scores": best["criterion_scores"],
            "explanation": best["explanation"],
            "best_match": best,
            "matches": group["matches"],
            "availability": {
                "available_quantity": round(total, 4),
                "unit": demand.get("unit", "kg"),
                "remaining_demand": remaining,
                "can_fulfil_remaining": total >= remaining,
                "partial_fulfilment_allowed": demand.get("allow_partial", True) is not False,
                "allocation_reserved": False,
            },
        })
    total_supply = sum(item["availability"]["available_quantity"] for item in results)
    for item in results:
        item["availability"]["collective_supply"] = round(total_supply, 4)
        item["availability"]["collectively_coverable"] = total_supply >= remaining
        item["availability"]["allocation_reserved"] = False
    return sorted(results, key=lambda item: (-item["match_score"], str(item["candidate_id"])))[:limit]


def rank_buyer_products(demands, preferences, products, weights=None, limit=MAX_RESULTS):
    """Rank listings against the buyer's stated filters or own demand requests."""
    best_by_product = {}
    for demand in demands or []:
        for match in rank_candidates(demand, products, "product", preferences, weights, limit=MAX_RESULTS):
            product_id = match["product_id"]
            current = best_by_product.get(product_id)
            if current is None or match["match_score"] > current["match_score"]:
                match["matched_demand_id"] = demand.get("id", demand.get("demand_id"))
                best_by_product[product_id] = match
    if not best_by_product and preferences:
        for product in products:
            demand = {**preferences, "crop": preferences.get("crop", product.get("crop")),
                      "requested_quantity": preferences.get("requested_quantity", 1),
                      "unit": preferences.get("unit", product.get("unit", "kg")),
                      "grade": preferences.get("grade", product.get("grade", "standard")),
                      "max_price_per_unit": preferences.get("max_price_per_unit"),
                      "required_by": preferences.get("required_by"),
                      "delivery_location": preferences.get("location"),
                      "allow_partial": True}
            match = recommend_candidate(demand, product, "product", preferences, weights)
            if match:
                best_by_product[match["product_id"]] = match
    return sorted(best_by_product.values(), key=lambda item: (-item["match_score"], str(item["candidate_id"])))[:limit]


def _with_aggregate_quantity(match, available, remaining, listing_count, unit, weights=None):
    """Adjust a farmer/demand score for compatible supply across its listings."""
    result = dict(match)
    scores = dict(match["criterion_scores"])
    scores["quantity_fit"] = min(available / remaining, 1.0) if remaining > 0 else 0.0
    result["criterion_scores"] = scores
    result["match_score"] = weighted_score(scores, weights)
    explanation = {
        "reasons": list(match["explanation"]["reasons"]),
        "limitations": list(match["explanation"]["limitations"]),
    }
    if remaining > 0:
        if available >= remaining:
            quantity_reason = f"Can cover the remaining {remaining:g} {unit} across {listing_count} compatible listing(s)"
        else:
            quantity_reason = f"Can supply {available:g} of {remaining:g} {unit} across {listing_count} compatible listing(s)"
        if len(explanation["reasons"]) > 1:
            explanation["reasons"][1] = quantity_reason
        else:
            explanation["reasons"].append(quantity_reason)
    result["explanation"] = explanation
    return result
