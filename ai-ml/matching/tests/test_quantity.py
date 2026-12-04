from matching.quantity import convert_quantity, quantity_fit


def test_supported_mass_unit_conversions_are_explicit():
    assert convert_quantity(1, "quintal", "kg") == 100
    assert convert_quantity(1, "tonne", "quintal") == 10
    assert convert_quantity(1, "crate", "kg") is None


def test_same_unknown_unit_is_compatible_without_conversion():
    assert convert_quantity(12, "crate", "crate") == 12
    assert convert_quantity(12, "crate", "box") is None


def test_quantity_fit_uses_remaining_demand_and_current_available_quantity():
    result = quantity_fit(
        {"requested_quantity": 100, "accepted_quantity": 25, "unit": "quintal"},
        {"quantity": 70, "available_quantity": 0.5, "unit": "tonne"},
    )
    assert result["remaining"] == 75
    assert result["available"] == 5
    assert result["fit"] == 5 / 75
