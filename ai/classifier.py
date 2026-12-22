"""Image classification. Uses your fine-tuned model in ai/model if present,
otherwise pretrained CLIP zero-shot (downloaded on first use)."""
from functools import lru_cache
from pathlib import Path

MODEL_DIR = Path(__file__).parent / "model"
CATEGORIES = {
    "pothole": "Road Damage & Potholes",
    "garbage": "Garbage & Sanitation",
    "waterlogging": "Waterlogging",
    "streetlight": "Broken Streetlights",
}
PROMPTS = {
    "a photo of a pothole in a damaged road": "pothole",
    "a photo of a pile of garbage on a street": "garbage",
    "a photo of a waterlogged, flooded street": "waterlogging",
    "a photo of a broken street light": "streetlight",
    "a photo of a normal clean street": "other",
    "a photo of a person, animal or indoor object": "other",
}
MIN_CONFIDENCE = 0.5


@lru_cache(maxsize=1)
def load_model():
    from transformers import pipeline
    if (MODEL_DIR / "config.json").exists():
        return pipeline("image-classification", model=str(MODEL_DIR)), "fine-tuned"
    return pipeline("zero-shot-image-classification", model="openai/clip-vit-base-patch32"), "clip-zero-shot"


def classify(image):
    model, name = load_model()
    if name == "fine-tuned":
        output = model(image, top_k=None)
    else:
        output = model(image, candidate_labels=list(PROMPTS), hypothesis_template="{}")
    scores = {}
    for row in output:
        key = PROMPTS.get(row["label"], row["label"])
        scores[key] = scores.get(key, 0) + row["score"]
    best = max(scores, key=scores.get)
    confidence = round(float(scores[best]), 3)
    sure = best in CATEGORIES and confidence >= MIN_CONFIDENCE
    return {"category": CATEGORIES[best] if sure else None, "confidence": confidence, "model": name}
