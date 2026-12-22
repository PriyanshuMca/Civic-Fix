"""Rule-based priority score (0-100) with reasons, so officers can check it."""
BASE = {"Waterlogging": 50, "Road Damage & Potholes": 45, "Water Leakage": 45,
        "Broken Streetlights": 40, "Damaged Sidewalks & Drainage": 40, "Garbage & Sanitation": 35}
RULES = [
    (25, "safety hazard", ["accident", "injur", "danger", "electric", "live wire", "open manhole", "दुर्घटना", "खतरा", "khatra"]),
    (15, "near a sensitive place", ["school", "hospital", "college", "market", "station"]),
    (10, "severe or long-running", ["deep", "huge", "severe", "overflow", "blocked", "days", "week"]),
]


def score(category, text, similar_nearby=0):
    total, reasons = BASE.get(category, 30), [f"category: {category}"]
    lower = text.lower()
    for points, reason, words in RULES:
        if any(w in lower for w in words):
            total += points
            reasons.append(reason)
    if similar_nearby:
        total += min(similar_nearby * 8, 24)
        reasons.append(f"{similar_nearby} similar report(s) nearby")
    total = min(total, 100)
    level = "High" if total >= 70 else "Medium" if total >= 45 else "Low"
    return {"score": total, "level": level, "reasons": reasons}
