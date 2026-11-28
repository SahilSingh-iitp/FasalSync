def score_candidate(demand: dict, farmer: dict):
    """Explainable baseline ranker. It recommends only; it never accepts an offer."""
    if demand.get("crop","").strip().lower() != farmer.get("crop","").strip().lower():
        return None
    if demand.get("unit","kg") != farmer.get("unit","kg"):
        return None
    if demand.get("grade","standard").lower() != farmer.get("grade","standard").lower():
        return None
    requested = float(demand.get("quantity", 0))
    available = float(farmer.get("quantity", 0))
    if requested <= 0 or available <= 0:
        return None
    quantity_fit = min(available / requested, 1.0)
    location_fit = 1.0 if demand.get("location","").lower() == farmer.get("location","").lower() else 0.5
    max_price = demand.get("max_price")
    price = float(farmer.get("price", 0))
    if max_price is not None and price > float(max_price):
        return None
    price_fit = 1.0 if max_price is None else max(0.0, 1 - price / max(float(max_price), 1))
    score = round(100 * (0.55*quantity_fit + 0.25*location_fit + 0.20*price_fit), 2)
    return {"score":score,"reasons":{"quantity_fit":round(quantity_fit,3),"location_fit":location_fit,"price_fit":round(price_fit,3)}}
