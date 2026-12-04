"""Hard eligibility checks shared by all matching workflows."""

from datetime import date, datetime

from .config import COMPATIBLE_GRADE_PAIRS, CROP_ALIASES, CROP_NAME_DESCRIPTORS
from .quantity import normalize_unit, quantity_fit


def _normalized_text(value):
    return " ".join(str(value or "").strip().casefold().split())


def _crop_tokens(value):
    tokens = _normalized_text(value).split()
    return {CROP_ALIASES.get(token, token) for token in tokens}


def crop_compatibility(requested, offered):
    requested_tokens = _crop_tokens(requested)
    offered_tokens = _crop_tokens(offered)
    if not requested_tokens or not offered_tokens:
        return 0.0
    if requested_tokens == offered_tokens:
        return 1.0
    # Accept explicit crop-name descriptors (for example "basmati rice")
    # when the complete requested crop token set is present.
    if requested_tokens.issubset(offered_tokens):
        extras = offered_tokens - requested_tokens
        return 0.85 if extras and extras.issubset(CROP_NAME_DESCRIPTORS) else 0.0
    if offered_tokens.issubset(requested_tokens):
        extras = requested_tokens - offered_tokens
        return 0.85 if extras and extras.issubset(CROP_NAME_DESCRIPTORS) else 0.0
    return 0.0


def _parse_date(value):
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value
    if not value:
        return None
    try:
        return date.fromisoformat(str(value)[:10])
    except (TypeError, ValueError):
        return None


def grade_compatibility(requested, offered):
    requested_grade = _normalized_text(requested or "standard")
    offered_grade = _normalized_text(offered or "standard")
    if requested_grade == offered_grade:
        return 1.0
    if (requested_grade, offered_grade) in COMPATIBLE_GRADE_PAIRS:
        return 0.8
    return None


def check_eligibility(demand, supply, today=None):
    """Return eligibility plus normalized capacity, or an explicit rejection."""
    today = today or date.today()
    crop_score = crop_compatibility(demand.get("crop"), supply.get("crop"))
    if crop_score == 0:
        return None, "Crop is incompatible"

    demand_unit = normalize_unit(demand.get("unit", "kg"))
    supply_unit = normalize_unit(supply.get("unit", "kg"))
    capacity = quantity_fit(demand, supply)
    if capacity is None:
        if demand_unit != supply_unit and not _units_convertible(demand_unit, supply_unit):
            return None, "Measurement units are incompatible or unsupported"
        return None, "Quantity or available stock is missing, invalid, or zero"

    status = _normalized_text(supply.get("status"))
    if status and status != "active":
        return None, f"Listing is {status}, not active"

    available_until = _parse_date(supply.get("available_until"))
    if available_until and available_until < today:
        return None, "Listing has expired"
    required_by = _parse_date(demand.get("required_by"))
    if required_by and required_by < today:
        return None, "Demand required-by date has passed"
    if required_by and available_until and available_until < required_by:
        return None, "Listing availability ends before the requested date"

    requested_grade = demand.get("grade", "standard")
    offered_grade = supply.get("grade", "standard")
    grade_score = grade_compatibility(requested_grade, offered_grade)
    if grade_score is None:
        return None, "Requested grade is not available and no alternative is configured"

    if demand.get("allow_partial") is False and capacity["available"] < capacity["remaining"]:
        return None, "Buyer does not allow partial fulfilment and listing stock is insufficient"

    budget = _finite_number(demand.get("max_price_per_unit", demand.get("max_price")))
    price = _finite_number(supply.get("price_per_unit", supply.get("price")))
    if budget is not None and price is not None and price > budget:
        return None, "Asking price exceeds the buyer's limit"

    maximum_distance = _finite_number(demand.get("max_distance_km"))
    if maximum_distance is not None:
        # Distance filtering is applied by scoring once coordinates are present.
        coords = (demand.get("latitude"), demand.get("longitude"), supply.get("latitude"), supply.get("longitude"))
        if all(value is not None for value in coords):
            from .distance import distance_for
            distance = distance_for(demand, supply)
            if distance is not None and distance > maximum_distance:
                return None, "Listing is outside the requested delivery radius"

    return {
        "crop_score": crop_score,
        "grade_score": grade_score,
        "capacity": capacity,
        "price": price,
        "budget": budget,
        "available_until": available_until,
        "required_by": required_by,
    }, None


def _finite_number(value):
    try:
        number = float(value)
        return number if number >= 0 and number < float("inf") else None
    except (TypeError, ValueError):
        return None


def _units_convertible(first, second):
    from .quantity import UNIT_TO_KG
    return first in UNIT_TO_KG and second in UNIT_TO_KG
