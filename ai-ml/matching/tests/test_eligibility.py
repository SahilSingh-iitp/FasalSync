from datetime import date, timedelta

from matching.eligibility import check_eligibility


def test_paused_expired_and_unavailable_listings_are_removed():
    demand = {"crop": "rice", "requested_quantity": 1, "unit": "kg"}
    base = {"crop": "rice", "quantity": 1, "unit": "kg", "status": "active"}
    assert check_eligibility(demand, {**base, "status": "paused"})[0] is None
    assert check_eligibility(demand, {**base, "quantity": 0})[0] is None
    assert check_eligibility(demand, {**base, "available_until": date.today() - timedelta(days=1)})[0] is None


def test_grade_alternatives_are_used_only_when_explicitly_configured(monkeypatch):
    import matching.eligibility as module

    demand = {"crop": "rice", "requested_quantity": 1, "unit": "kg", "grade": "A"}
    product = {"crop": "rice", "quantity": 1, "unit": "kg", "grade": "B", "status": "active"}
    assert check_eligibility(demand, product)[0] is None
    monkeypatch.setattr(module, "COMPATIBLE_GRADE_PAIRS", {("a", "b")})
    assert check_eligibility(demand, product)[0]["grade_score"] == 0.8


def test_required_date_and_partial_fulfilment_rules_are_enforced():
    future = date.today() + timedelta(days=7)
    demand = {"crop": "rice", "requested_quantity": 100, "unit": "kg",
              "required_by": future, "allow_partial": False}
    product = {"crop": "rice", "quantity": 50, "unit": "kg", "status": "active",
               "available_until": future}
    assert check_eligibility(demand, product)[0] is None
    enough = {**product, "quantity": 100}
    assert check_eligibility(demand, enough)[0]["capacity"]["available"] == 100


def test_price_ceiling_rejects_only_prices_that_exceed_it():
    demand = {"crop": "rice", "requested_quantity": 1, "unit": "kg", "max_price_per_unit": 10}
    assert check_eligibility(demand, {"crop": "rice", "quantity": 1, "unit": "kg", "price_per_unit": 11})[0] is None
    assert check_eligibility(demand, {"crop": "rice", "quantity": 1, "unit": "kg", "price_per_unit": 9})[0] is not None
