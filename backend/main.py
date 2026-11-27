from pathlib import Path
import joblib
import pandas as pd
import cv2
import numpy as np

from fastapi import FastAPI, HTTPException, UploadFile, File
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from pydantic import BaseModel

from feature_extractor import extract_features


# ------------------------------------
# 1. Create the FastAPI application
# ------------------------------------

app = FastAPI(
    title="QR Shield API",
    description="AI-powered QR code and URL scam risk analyzer",
    version="1.0.0"
)


# Allow our frontend to communicate with the backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ------------------------------------
# 2. Load the trained ML model
# ------------------------------------

BASE_DIR = Path(__file__).resolve().parent.parent
MODEL_PATH = BASE_DIR / "model" / "qr_model.pkl"

model_bundle = joblib.load(MODEL_PATH)

model = model_bundle["model"]
FEATURE_NAMES = model_bundle["feature_names"]

print("QR Shield ML model loaded successfully!")


# ------------------------------------
# 3. Define the input format
# ------------------------------------

class URLRequest(BaseModel):
    url: str


# ------------------------------------
# 4. Home endpoint
# ------------------------------------

@app.get("/")
def home():
    return FileResponse(BASE_DIR / "frontend" / "index.html")


# ------------------------------------
# 5. Analyze URL endpoint
# ------------------------------------

@app.post("/api/analyze")
def analyze_url(request: URLRequest):

    url = request.url.strip()

    if not url:
        raise HTTPException(
            status_code=400,
            detail="Please provide a URL."
        )

    # Extract URL features
    features, indicators = extract_features(url)

    # Arrange features in the exact order used during training
    feature_data = pd.DataFrame(
        [[features[name] for name in FEATURE_NAMES]],
        columns=FEATURE_NAMES
    )

    # Predict classification
    prediction = int(model.predict(feature_data)[0])

    # Get phishing probability
    probabilities = model.predict_proba(feature_data)[0]
    phishing_index = list(model.classes_).index(1)
    phishing_probability = float(probabilities[phishing_index])

    # Risk level
    if phishing_probability >= 0.70:
        risk_level = "High"
    elif phishing_probability >= 0.40:
        risk_level = "Medium"
    else:
        risk_level = "Low"

    if prediction == 1:
        verdict = "Potentially Malicious"
    else:
        verdict = "Likely Legitimate"

    return {
        "url": url,
        "prediction": prediction,
        "verdict": verdict,
        "risk_level": risk_level,
        "risk_score": round(phishing_probability * 100, 2),
        "indicators": indicators,
        "recommendation": (
            "Avoid opening this link. Verify it through the official website."
            if prediction == 1
            else "No major suspicious patterns detected. Still verify the website before entering sensitive information."
        )
    }

@app.post("/api/scan-qr")
async def scan_qr(file: UploadFile = File(...)):

    # Read the uploaded image
    image_bytes = await file.read()

    # Convert image bytes into an OpenCV image
    image_array = np.frombuffer(image_bytes, np.uint8)
    image = cv2.imdecode(image_array, cv2.IMREAD_COLOR)

    # Check whether the image is valid
    if image is None:
        raise HTTPException(
            status_code=400,
            detail="Invalid image. Please upload a valid QR image."
        )

    # Decode QR code
    detector = cv2.QRCodeDetector()
    decoded_text, points, _ = detector.detectAndDecode(image)

    # Check if QR code was detected
    if not decoded_text:
        raise HTTPException(
            status_code=400,
            detail="No QR code detected in the uploaded image."
        )

    # Ensure decoded content is a URL
    if not decoded_text.startswith(("http://", "https://")):
        raise HTTPException(
            status_code=400,
            detail="The QR code does not contain a website URL."
        )

    # Send the decoded URL to our existing ML analyzer
    analysis = analyze_url(URLRequest(url=decoded_text))

    # Return decoded URL and ML analysis
    return {
        "decoded_url": decoded_text,
        **analysis
    }

app.mount(
    "/",
    StaticFiles(directory=BASE_DIR / "frontend", html=True),
    name="frontend"
)