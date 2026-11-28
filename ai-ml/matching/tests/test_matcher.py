from matching.matcher import score_candidate
def test_matching_compatible():
    d={"crop":"wheat","quantity":100,"unit":"kg","grade":"A","location":"Patna","max_price":20}
    f={"crop":"Wheat","quantity":100,"unit":"kg","grade":"A","location":"Patna","price":10}
    assert score_candidate(d,f)["score"]==100
def test_wrong_crop_is_filtered():
    assert score_candidate({"crop":"wheat"},{"crop":"rice"}) is None
