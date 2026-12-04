from matching.distance import distance_for, haversine_km


def test_haversine_returns_straight_line_distance_in_kilometres():
    assert 111 < haversine_km(0, 0, 0, 1) < 112


def test_missing_or_invalid_coordinates_have_no_fabricated_distance():
    assert distance_for({"location": "Patna"}, {"location": "Delhi"}) is None
    assert haversine_km(100, 0, 0, 0) is None
