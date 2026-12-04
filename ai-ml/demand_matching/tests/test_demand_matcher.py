from demand_matching.demand_matcher import rank_demands_for_supply, rank_farmers_for_demand


def test_farmer_candidates_rank_by_match_score():
    demand = {"id": "d1", "crop": "rice", "quantity": 10, "unit": "kg", "grade": "A",
              "location": "X", "max_price": 20}
    listings = [
        {"id": "p1", "farmer_id": "a", "crop": "rice", "quantity": 10, "unit": "kg",
         "grade": "A", "location": "X", "price": 10, "status": "active"},
        {"id": "p2", "farmer_id": "b", "crop": "rice", "quantity": 5, "unit": "kg",
         "grade": "A", "location": "Y", "price": 15, "status": "active"},
    ]
    result = rank_farmers_for_demand(demand, listings)
    assert result[0]["match_score"] >= result[1]["match_score"]
    assert {entry["candidate_id"] for entry in result} == {"a", "b"}


def test_rank_demands_for_farmer_supply_and_include_reasoned_match():
    demands = [
        {"id": "d1", "crop": "rice", "requested_quantity": 10, "unit": "kg",
         "grade": "A", "delivery_location": "X", "max_price_per_unit": 10,
         "allow_partial": True},
        {"id": "d2", "crop": "wheat", "requested_quantity": 10, "unit": "kg",
         "grade": "A", "delivery_location": "X", "allow_partial": True},
    ]
    products = [{"id": "p1", "farmer_id": "f1", "crop": "rice", "quantity": 10,
                 "unit": "kg", "grade": "A", "location": "X", "price_per_unit": 8,
                 "status": "active"}]
    ranked = rank_demands_for_supply(demands, products)
    assert [entry["demand_id"] for entry in ranked] == ["d1"]
    assert ranked[0]["best_match"]["product_id"] == "p1"
    assert ranked[0]["best_match"]["explanation"]["reasons"]
    assert ranked[0]["availability"]["allocation_reserved"] is False


def test_buyer_product_recommendations_use_open_demand_or_explicit_preferences():
    from matching.engine import rank_buyer_products

    products = [
        {"id": "p1", "crop": "rice", "quantity": 20, "unit": "kg", "grade": "standard",
         "price_per_unit": 10, "status": "active"},
        {"id": "p2", "crop": "wheat", "quantity": 20, "unit": "kg", "grade": "standard",
         "price_per_unit": 10, "status": "active"},
    ]
    requests = [{"id": "d1", "crop": "rice", "requested_quantity": 5, "accepted_quantity": 0,
                 "unit": "kg", "grade": "standard", "max_price_per_unit": 20,
                 "allow_partial": True}]
    result = rank_buyer_products(requests, None, products)
    assert [item["product_id"] for item in result] == ["p1"]
    assert result[0]["matched_demand_id"] == "d1"


def test_explicit_buyer_filters_return_explainable_product_results():
    from matching.engine import rank_buyer_products

    products = [{"id": "p1", "crop": "potatoes", "quantity": 5, "unit": "kg",
                 "grade": "standard", "price_per_unit": 12, "status": "active"}]
    result = rank_buyer_products([], {"crop": "potato", "unit": "kg", "max_price_per_unit": 20}, products)
    assert len(result) == 1
    assert result[0]["explanation"]["reasons"]
