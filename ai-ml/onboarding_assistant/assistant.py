REQUIRED_FIELDS = ["crop", "quantity", "unit", "grade", "location", "price"]
def review_listing(draft: dict):
    missing=[field for field in REQUIRED_FIELDS if draft.get(field) in (None,"")]
    crop=draft.get("crop","produce")
    title=f"Fresh {crop} available from farmer" if crop!="produce" else "Fresh produce listing"
    return {"suggested_title":title,"missing_fields":missing,
            "description":"Review and complete the missing details before publishing.",
            "requires_farmer_approval":True}
