from demand_analytics.analytics import summarise_demands
def test_empty_analytics():
    assert summarise_demands([])["total_requests"]==0
