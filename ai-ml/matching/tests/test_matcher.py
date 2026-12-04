from datetime import date, timedelta

from matching.engine import rank_candidates, rank_farmers_for_demand
from matching.matcher import score_candidate


def demand(**overrides):
    return {
        "id": "demand-1", "crop": "wheat", "requested_quantity": 100,
        "accepted_quantity": 0, "unit": "kg", "grade": "standard",
        "delivery_location": "Patna", "max_price_per_unit": 20,
        "allow_partial": True, **overrides,
    }


def listing(**overrides):
    return {
        "id": "product-1", "farmer_id": "farmer-1", "crop": "wheat",
        "quantity": 100, "unit": "kg", "grade": "standard",
        "location": "Patna", "price_per_unit": 10, "status": "active",
        **overrides,
    }


def test_exact_crop_and_compatible_candidate_has_explanation():
    result = score_candidate(demand(), listing())
    assert result["score"] > 80
    assert "Exact crop match" in result["reasons"]
    assert result["criterion_scores"]["distance_fit"] is None
    assert any("coordinates" in item for item in result["limitations"])


def test_incompatible_crop_is_filtered():
    assert score_candidate(demand(), listing(crop="rice")) is None
    assert score_candidate(demand(crop="wheat"), listing(crop="wheat flour")) is None


def test_crop_descriptors_and_plural_aliases_are_compatible():
    result = score_candidate(demand(crop="Tomatoes"), listing(crop="Heirloom Tomato"))
    assert result is not None
    assert "Crop name matches with a configured/common descriptor variant" in result["reasons"]


def test_quantity_conversion_accepted_quantity_and_partial_fulfilment():
    result = score_candidate(
        demand(requested_quantity=100, accepted_quantity=25, unit="quintal", max_price_per_unit=2000),
        listing(quantity=50, unit="tonne", price_per_unit=1500),
    )
    assert result["availability"]["remaining_demand"] == 75
    assert result["availability"]["available_quantity"] == 500
    assert result["availability"]["can_fulfil_remaining"] is True

    partial = score_candidate(
        demand(requested_quantity=100, unit="quintal", max_price_per_unit=2000),
        listing(quantity=25, unit="quintal", price_per_unit=1500),
    )
    assert partial["availability"]["can_fulfil_remaining"] is False
    assert partial["availability"]["partial_fulfilment_allowed"] is True

    reserved = score_candidate(
        demand(requested_quantity=100, unit="kg", max_price_per_unit=20),
        listing(quantity=90, available_quantity=15),
    )
    assert reserved["availability"]["available_quantity"] == 15


def test_partial_forbidden_and_incompatible_units_are_filtered():
    assert score_candidate(demand(allow_partial=False), listing(quantity=20)) is None
    assert score_candidate(demand(unit="dozen"), listing(unit="kg")) is None


def test_exact_grade_and_only_configured_alternatives_are_eligible(monkeypatch):
    import matching.eligibility as eligibility

    assert score_candidate(demand(grade="A"), listing(grade="B")) is None
    monkeypatch.setattr(eligibility, "COMPATIBLE_GRADE_PAIRS", {("a", "b")})
    compatible = score_candidate(demand(grade="A"), listing(grade="B"))
    assert compatible["criterion_scores"]["quality_fit"] == 0.8


def test_budget_is_enforced_and_missing_price_is_not_fabricated():
    assert score_candidate(demand(max_price_per_unit=5), listing(price_per_unit=10)) is None
    result = score_candidate(demand(max_price_per_unit=5), listing(price_per_unit=None))
    assert result is not None
    assert result["criterion_scores"]["price_fit"] is None
    assert any("price is missing" in item for item in result["limitations"])


def test_expired_paused_zero_stock_and_past_deadline_are_filtered():
    assert score_candidate(demand(), listing(status="paused")) is None
    assert score_candidate(demand(), listing(quantity=0)) is None
    assert score_candidate(demand(), listing(available_until=date.today() - timedelta(days=1))) is None
    assert score_candidate(demand(required_by=date.today() - timedelta(days=1)), listing()) is None


def test_required_by_must_be_within_listing_availability():
    future = date.today() + timedelta(days=10)
    available = date.today() + timedelta(days=5)
    assert score_candidate(demand(required_by=future), listing(available_until=available)) is None


def test_multiple_farmers_are_ranked_with_collective_quantity_without_allocation():
    request = demand(requested_quantity=100, max_price_per_unit=20)
    candidates = [
        listing(id="p-a", farmer_id="a", quantity=25, price_per_unit=10),
        listing(id="p-b", farmer_id="b", quantity=50, price_per_unit=12),
        listing(id="p-c", farmer_id="c", quantity=40, price_per_unit=15),
    ]
    ranked = rank_farmers_for_demand(request, candidates)
    assert len(ranked) == 3
    assert ranked[0]["match_score"] >= ranked[-1]["match_score"]
    assert sum(item["availability"]["available_quantity"] for item in ranked) == 115
    assert all(item["availability"]["allocation_reserved"] is False for item in ranked)
    assert all(item["availability"]["collectively_coverable"] is True for item in ranked)


def test_haversine_distance_and_missing_coordinates():
    from matching.distance import distance_for, haversine_km

    assert 111 < haversine_km(0, 0, 0, 1) < 112
    assert distance_for(demand(), listing()) is None
    assert haversine_km(100, 0, 0, 0) is None


def test_distance_filter_uses_coordinates_when_present():
    far_demand = demand(latitude=0, longitude=0, max_distance_km=1)
    far_listing = listing(latitude=0, longitude=2)
    assert score_candidate(far_demand, far_listing) is None
    near = score_candidate(demand(latitude=0, longitude=0), listing(latitude=0, longitude=0.1))
    assert near["distance_km"] is not None
    assert near["criterion_scores"]["distance_fit"] > 0


def test_weight_configuration_changes_ranking():
    from matching.scoring import weighted_score

    quantity_wins = {"quantity_fit": 0.9, "price_fit": 0.1}
    price_wins = {"quantity_fit": 0.1, "price_fit": 0.9}
    candidate_a = {"quantity_fit": 0.9, "price_fit": 0.2}
    candidate_b = {"quantity_fit": 0.3, "price_fit": 0.9}
    assert weighted_score(candidate_a, quantity_wins) > weighted_score(candidate_b, quantity_wins)
    assert weighted_score(candidate_a, price_wins) < weighted_score(candidate_b, price_wins)


def test_invalid_numbers_do_not_create_recommendations():
    assert score_candidate(demand(requested_quantity="NaN"), listing()) is None
