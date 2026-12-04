"""Distance helpers. Text locations are never converted into coordinates."""

from math import asin, cos, radians, sin, sqrt


def haversine_km(latitude_a, longitude_a, latitude_b, longitude_b):
    values = (latitude_a, longitude_a, latitude_b, longitude_b)
    try:
        lat_a, lon_a, lat_b, lon_b = (float(value) for value in values)
    except (TypeError, ValueError):
        return None
    if not all(-90 <= lat <= 90 for lat in (lat_a, lat_b)):
        return None
    if not all(-180 <= lon <= 180 for lon in (lon_a, lon_b)):
        return None
    delta_lat = radians(lat_b - lat_a)
    delta_lon = radians(lon_b - lon_a)
    arc = sin(delta_lat / 2) ** 2 + cos(radians(lat_a)) * cos(radians(lat_b)) * sin(delta_lon / 2) ** 2
    return 6371.0088 * 2 * asin(sqrt(min(1.0, arc)))


def distance_for(demand, supply):
    """Return km only when both records provide valid coordinates."""
    return haversine_km(
        demand.get("latitude"), demand.get("longitude"),
        supply.get("latitude"), supply.get("longitude"),
    )
