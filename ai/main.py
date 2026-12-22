"""Run from the ai folder:  uvicorn main:app --port 8001"""
from io import BytesIO

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from PIL import Image, ImageOps
from pydantic import BaseModel

import classifier
import duplicate
import priority

app = FastAPI(title="CivicFix AI Service")
app.add_middleware(CORSMiddleware, allow_origins=["http://localhost:8000", "http://127.0.0.1:8000"],
                   allow_methods=["*"], allow_headers=["*"])


@app.post("/classify")
def classify(file: UploadFile = File(...)):
    data = file.file.read(10 * 1024 * 1024 + 1)
    if len(data) > 10 * 1024 * 1024:
        raise HTTPException(413, "Image is larger than 10 MB")
    try:
        image = ImageOps.exif_transpose(Image.open(BytesIO(data))).convert("RGB")
    except Exception:
        raise HTTPException(400, "Not a valid image")
    try:
        result = classifier.classify(image)
    except Exception as error:
        raise HTTPException(503, f"Model could not run: {error}")
    return {**result, "imageHash": duplicate.image_hash(image)}


class Complaint(BaseModel):
    title: str
    description: str
    category: str
    location: str = ""
    lat: float | None = None
    lng: float | None = None
    imageHash: str | None = None


class AnalyzeRequest(BaseModel):
    complaint: Complaint
    existing: list[dict] = []


@app.post("/analyze")
def analyze(request: AnalyzeRequest):
    new = request.complaint.model_dump()
    matches = duplicate.find_duplicates(new, request.existing)
    text = f"{new['title']} {new['description']} {new['location']}"
    return {"priority": priority.score(new["category"], text, len(matches)), "duplicates": matches}
