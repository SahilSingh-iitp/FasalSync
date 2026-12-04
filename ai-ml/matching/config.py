"""Provisional, adjustable weights for the explainable matching baseline.

These are initial product choices, not scientifically validated weights. The
scorer renormalizes over criteria for which the request contains real data.
Crop compatibility and quantity lead because they determine whether a match is
possible. Price and grade matter to a usable offer; distance is meaningful only
when both parties have coordinates. Delivery and saved preferences start lower
because the current database does not yet store those signals reliably.
"""

DEFAULT_WEIGHTS = {
    "product_compatibility": 0.20,
    "quantity_fit": 0.20,
    "distance_fit": 0.15,
    "quality_fit": 0.15,
    "price_fit": 0.15,
    "delivery_fit": 0.10,
    "preference_fit": 0.05,
}

# Alternative grades are intentionally empty until FasalSync defines an
# explicit grade policy. Add normalized (requested_grade, offered_grade) pairs
# only after product policy owners confirm the equivalence.
COMPATIBLE_GRADE_PAIRS = set()

# Explicit common crop name variants; descriptors such as "heirloom" or
# "basmati" can accompany a crop token without making it a different crop.
CROP_ALIASES = {
    "tomatoes": "tomato", "potatoes": "potato", "onions": "onion",
    "mangoes": "mango", "bananas": "banana", "apples": "apple",
    "oranges": "orange", "carrots": "carrot", "beans": "bean",
    "peas": "pea", "chillies": "chilli", "chilies": "chilli",
}

CROP_NAME_DESCRIPTORS = {
    "fresh", "red", "white", "green", "yellow", "baby", "heirloom",
    "basmati", "whole", "hill", "robusta", "alphonso", "premium", "organic",
}

DISTANCE_SCORE_SCALE_KM = 100.0
MAX_CANDIDATES = 500
MAX_RESULTS = 100
