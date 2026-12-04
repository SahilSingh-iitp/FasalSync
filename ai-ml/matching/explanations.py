"""Human-readable explanations and explicit data limitations."""


def explain_match(demand, supply, eligibility, scores, distance_km):
    reasons = []
    limitations = []
    crop_score = eligibility["crop_score"]
    if crop_score == 1:
        reasons.append("Exact crop match")
    else:
        reasons.append("Crop name matches with a configured/common descriptor variant")

    capacity = eligibility["capacity"]
    if capacity["available"] >= capacity["remaining"]:
        reasons.append(f"Listing can cover the remaining {capacity['remaining']:g} {capacity['unit']}")
    else:
        percent = round(capacity["available"] / capacity["remaining"] * 100)
        reasons.append(f"Listing can supply {percent}% of the remaining quantity")

    if scores["quality_fit"] == 1:
        reasons.append("Requested quality grade matches exactly")
    else:
        reasons.append("Grade is compatible under an explicit configured alternative")

    if eligibility["budget"] is None:
        limitations.append("Buyer budget was not provided; price fit is not scored")
    elif eligibility["price"] is None:
        limitations.append("Listing price is missing; confirm price with the farmer")
    else:
        reasons.append("Asking price is within the buyer's price limit")

    if distance_km is None:
        limitations.append("Geographical distance is unavailable because coordinates are not stored")
    else:
        reasons.append(f"Approximately {distance_km:.1f} km away by straight-line distance")

    if scores["delivery_fit"] is None:
        limitations.append("Delivery preference compatibility is unavailable")
    elif scores["delivery_fit"] == 1:
        reasons.append("Listing supports the requested delivery preference")
    else:
        limitations.append("Listing does not advertise the requested delivery preference")

    if scores["preference_fit"] is None:
        limitations.append("No saved buyer preference profile is available; explicit request filters are scored separately")
    else:
        reasons.append("Listing was compared with the provided buyer preferences")

    if eligibility["available_until"] is None:
        limitations.append("Listing availability end date is not set")
    if not supply.get("status"):
        limitations.append("Listing status was not provided to the matching service")
    limitations.append("Availability is a point-in-time estimate; it is not reserved and may be recommended for other demands")

    return {"reasons": reasons, "limitations": limitations}
