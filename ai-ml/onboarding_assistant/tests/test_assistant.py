from onboarding_assistant.assistant import review_listing
def test_missing_fields_are_reported():
    result=review_listing({"crop":"tomato"})
    assert "quantity" in result["missing_fields"]
    assert result["requires_farmer_approval"] is True
