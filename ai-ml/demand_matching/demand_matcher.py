from matching.matcher import score_candidate
def rank_farmers_for_demand(demand, farmers):
    ranked=[]
    for farmer in farmers:
        result=score_candidate(demand,farmer)
        if result:
            ranked.append({"farmer_id":farmer.get("farmer_id"),**result})
    return sorted(ranked,key=lambda item:item["score"],reverse=True)
