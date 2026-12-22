"""Duplicate = open complaint, same category, close by, and similar text or photo."""
from difflib import SequenceMatcher
from math import asin, cos, radians, sin, sqrt

from PIL import Image

RADIUS_M = 100


def image_hash(image):
    """64-bit difference hash, survives resizing and re-compression."""
    px = list(image.convert("L").resize((9, 8), Image.LANCZOS).getdata())
    bits = "".join("1" if px[r * 9 + c] > px[r * 9 + c + 1] else "0" for r in range(8) for c in range(8))
    return f"{int(bits, 2):016x}"


def distance_m(lat1, lng1, lat2, lng2):
    lat1, lng1, lat2, lng2 = map(radians, (lat1, lng1, lat2, lng2))
    h = sin((lat2 - lat1) / 2) ** 2 + cos(lat1) * cos(lat2) * sin((lng2 - lng1) / 2) ** 2
    return 2 * 6371000 * asin(sqrt(h))


def similarity(a, b):
    return SequenceMatcher(None, a.lower().strip(), b.lower().strip()).ratio()


def find_duplicates(new, existing):
    matches = []
    for old in existing:
        if old.get("status") in ("Resolved", "Rejected") or old.get("category") != new["category"]:
            continue
        metres = None
        if None not in (new.get("lat"), new.get("lng"), old.get("lat"), old.get("lng")):
            metres = distance_m(new["lat"], new["lng"], old["lat"], old["lng"])
            if metres > RADIUS_M:
                continue
        elif similarity(new.get("location", ""), old.get("location", "")) < 0.8:
            continue
        text = similarity(f"{new.get('title', '')} {new.get('description', '')}",
                          f"{old.get('title', '')} {old.get('description', '')}")
        same_photo = bool(
            new.get("imageHash") and old.get("imageHash")
            and bin(int(new["imageHash"], 16) ^ int(old["imageHash"], 16)).count("1") <= 8)
        # very close GPS points are enough to ask the citizen to check
        if same_photo or text >= 0.5 or (metres is not None and metres <= 25):
            matches.append({"id": old.get("id"), "title": old.get("title"), "samePhoto": same_photo,
                            "distanceM": None if metres is None else round(metres)})
    return matches[:5]
