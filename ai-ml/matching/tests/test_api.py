from fastapi.testclient import TestClient

from main import app

client = TestClient(app)


def test_private_matching_routes_return_structured_candidate_explanations():
    product = {"id": "p1", "farmer_id": "f1", "crop": "wheat", "quantity": 20,
               "unit": "kg", "grade": "standard", "price_per_unit": 5, "status": "active"}
    demand = {"id": "d1", "crop": "wheat", "requested_quantity": 10, "accepted_quantity": 0,
              "unit": "kg", "grade": "standard", "max_price_per_unit": 10,
              "allow_partial": True}

    farmers = client.post("/matching/demand/farmers", json={"demand": demand, "products": [product]})
    assert farmers.status_code == 200
    assert farmers.json()[0]["candidate_type"] == "farmer"
    assert farmers.json()[0]["criterion_scores"]
    assert farmers.json()[0]["explanation"]["limitations"]

    buyer = client.post("/matching/buyer/products", json={"demands": [demand], "products": [product]})
    assert buyer.status_code == 200
    assert buyer.json()[0]["candidate_type"] == "product"

    farmer = client.post("/matching/farmer/demands", json={"demands": [demand], "products": [product]})
    assert farmer.status_code == 200
    assert farmer.json()[0]["demand_id"] == "d1"


def test_matching_contract_rejects_missing_buyer_signals_and_invalid_limits():
    missing = client.post("/matching/buyer/products", json={"products": []})
    assert missing.status_code == 422

    invalid_limit = client.post("/matching/demand/farmers", json={
        "demand": {"crop": "wheat", "requested_quantity": 1},
        "products": [], "limit": 1000,
    })
    assert invalid_limit.status_code == 422
