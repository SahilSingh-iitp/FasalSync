"""Explicit quantity normalization for supported mass units."""

UNIT_TO_KG = {
    "kg": 1.0, "kilogram": 1.0, "kilograms": 1.0,
    "quintal": 100.0, "quintals": 100.0,
    "tonne": 1000.0, "tonnes": 1000.0, "metric ton": 1000.0,
    "metric tons": 1000.0,
}


def normalize_unit(unit):
    return " ".join(str(unit or "").strip().casefold().split())


def convert_quantity(value, from_unit, to_unit):
    """Convert only known compatible mass units; return None otherwise."""
    source_unit = normalize_unit(from_unit)
    target_unit = normalize_unit(to_unit)
    if source_unit and source_unit == target_unit:
        try:
            quantity = float(value)
            return quantity if quantity >= 0 and quantity < float("inf") else None
        except (TypeError, ValueError):
            return None
    source = UNIT_TO_KG.get(source_unit)
    target = UNIT_TO_KG.get(target_unit)
    if source is None or target is None:
        return None
    try:
        quantity = float(value)
    except (TypeError, ValueError):
        return None
    if quantity < 0:
        return None
    return quantity * source / target


def quantity_fit(demand, supply):
    requested = _finite_number(demand.get("requested_quantity", demand.get("quantity")))
    accepted = _finite_number(demand.get("accepted_quantity", 0))
    available = _finite_number(supply.get("available_quantity", supply.get("quantity")))
    if requested is None or accepted is None or available is None or requested <= 0 or available <= 0:
        return None
    remaining = max(requested - accepted, 0)
    available_in_demand_unit = convert_quantity(
        available,
        supply.get("unit", demand.get("unit", "kg")),
        demand.get("unit", "kg"),
    )
    if remaining <= 0 or available_in_demand_unit is None:
        return None
    return {
        "requested": requested,
        "accepted": accepted,
        "remaining": remaining,
        "available": available_in_demand_unit,
        "unit": normalize_unit(demand.get("unit", "kg")),
        "fit": min(available_in_demand_unit / remaining, 1.0),
        "remaining_coverage": min(available_in_demand_unit / remaining, 1.0),
    }


def _finite_number(value):
    try:
        number = float(value)
        return number if number >= 0 and number < float("inf") else None
    except (TypeError, ValueError):
        return None
