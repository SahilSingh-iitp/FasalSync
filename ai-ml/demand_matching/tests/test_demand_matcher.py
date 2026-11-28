from demand_matching.demand_matcher import rank_farmers_for_demand
def test_ranked_results_descend():
    d={"crop":"rice","quantity":10,"unit":"kg","grade":"A","location":"X"}
    fs=[{"farmer_id":"a","crop":"rice","quantity":10,"unit":"kg","grade":"A","location":"X","price":10},
        {"farmer_id":"b","crop":"rice","quantity":5,"unit":"kg","grade":"A","location":"Y","price":10}]
    result=rank_farmers_for_demand(d,fs)
    assert result[0]["score"] >= result[1]["score"]
