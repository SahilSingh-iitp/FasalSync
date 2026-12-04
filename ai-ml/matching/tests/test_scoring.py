from matching.engine import recommend_candidate
from matching.scoring import weighted_score


def test_missing_signals_are_omitted_and_reported():
    result = recommend_candidate(
        {"crop": "rice", "requested_quantity": 2, "unit": "kg"},
        {"id": "p1", "crop": "rice", "quantity": 2, "unit": "kg", "status": "active"},
    )
    assert result["criterion_scores"]["price_fit"] is None
    assert result["criterion_scores"]["distance_fit"] is None
    assert result["explanation"]["limitations"]


def test_delivery_and_user_preferences_are_scored_only_from_explicit_inputs():
    result = recommend_candidate(
        {"crop": "rice", "requested_quantity": 2, "unit": "kg",
         "delivery_preference": "pickup"},
        {"id": "p1", "farmer_id": "f1", "crop": "rice", "quantity": 2, "unit": "kg",
         "status": "active", "delivery_options": ["pickup"]},
        preferences={"preferred_farmer_ids": ["f1"]},
    )
    assert result["criterion_scores"]["delivery_fit"] == 1
    assert result["criterion_scores"]["preference_fit"] == 1


def test_weight_overrides_change_candidate_order():
    quantity_weights = {"quantity_fit": 0.9, "price_fit": 0.1}
    price_weights = {"quantity_fit": 0.1, "price_fit": 0.9}
    candidate_a = {"quantity_fit": 0.9, "price_fit": 0.2}
    candidate_b = {"quantity_fit": 0.3, "price_fit": 0.9}
    assert weighted_score(candidate_a, quantity_weights) > weighted_score(candidate_b, quantity_weights)
    assert weighted_score(candidate_a, price_weights) < weighted_score(candidate_b, price_weights)
