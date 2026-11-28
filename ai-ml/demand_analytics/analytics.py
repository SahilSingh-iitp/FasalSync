import pandas as pd
def summarise_demands(records: list[dict]):
    if not records:
        return {"total_requests":0,"by_crop":[],"by_location":[],"unfulfilled_quantity":0}
    frame=pd.DataFrame(records)
    by_crop=frame.groupby("crop",dropna=False)["requested_quantity"].sum().reset_index().to_dict("records")
    by_location=frame.groupby("delivery_location",dropna=False)["requested_quantity"].sum().reset_index().to_dict("records")
    remaining=(frame["requested_quantity"]-frame.get("accepted_quantity",0)).clip(lower=0).sum()
    return {"total_requests":len(frame),"by_crop":by_crop,"by_location":by_location,"unfulfilled_quantity":float(remaining)}
