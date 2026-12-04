from matching.engine import rank_candidates, rank_farmers_for_demand


def test_rank_changes_when_configurable_weights_change():
    demand = {"crop": "wheat", "requested_quantity": 100, "unit": "kg",
              "grade": "standard", "max_price_per_unit": 20, "allow_partial": True}
    candidates = [
        {"id": "large", "farmer_id": "a", "crop": "wheat", "quantity": 90,
         "unit": "kg", "grade": "standard", "price_per_unit": 19, "status": "active"},
        {"id": "cheap", "farmer_id": "b", "crop": "wheat", "quantity": 30,
         "unit": "kg", "grade": "standard", "price_per_unit": 2, "status": "active"},
    ]
    quantity_first = rank_candidates(demand, candidates, weights={
        "product_compatibility": 0, "quantity_fit": 0.9, "price_fit": 0.1,
    })
    price_first = rank_candidates(demand, candidates, weights={
        "product_compatibility": 0, "quantity_fit": 0.1, "price_fit": 0.9,
    })
    assert quantity_first[0]["product_id"] == "large"
    assert price_first[0]["product_id"] == "cheap"


def test_one_farmer_with_multiple_listings_has_aggregated_available_supply():
    demand = {"crop": "rice", "requested_quantity": 100, "unit": "kg",
              "grade": "standard", "allow_partial": True}
    listings = [
        {"id": "a", "farmer_id": "farmer-a", "crop": "rice", "quantity": 40,
         "unit": "kg", "grade": "standard", "status": "active"},
        {"id": "b", "farmer_id": "farmer-a", "crop": "rice", "quantity": 60,
         "unit": "kg", "grade": "standard", "status": "active"},
    ]
    recommendations = rank_farmers_for_demand(demand, listings)
    assert len(recommendations) == 1
    assert recommendations[0]["availability"]["available_quantity"] == 100
    assert recommendations[0]["availability"]["can_fulfil_remaining"] is True
    assert recommendations[0]["availability"]["collectively_coverable"] is True
    assert recommendations[0]["criterion_scores"]["quantity_fit"] == 1
