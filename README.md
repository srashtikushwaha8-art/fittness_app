# DOJO — AI-Based Personalized Diet & Fitness Platform

Full-stack mobile-first fitness and AI-based personalized diet recommendation platform built with **React 18 + TypeScript + Tailwind CSS + Vite**, **FastAPI + SQLite + SQLAlchemy**, **Pandas + NumPy + Scikit-learn**, and **OpenCV + MediaPipe**.

## Key Features
- **Standardized Nutrition Dataset (`backend/datasets/combined_foods.csv`):** 13,972 cleaned foods combining **618 Indian foods** (IFCT / CC0-1.0) and **13,354 International foods** (USDA FoodData Central) with source, dietary tag, and preparation type preserved without fabricating missing nutrients.
- **Nutrition Calculator:** BMI, Mifflin-St Jeor BMR, activity-adjusted TDEE, goal-based calorie targets (with minor `< 18` safety guards), protein/carbs/fat/fiber/water targets, and plain-English explainability.
- **Scikit-learn AI Diet Recommendation Engine:** Rule-based dietary/allergy/dislike/cuisine filtering + `StandardScaler`, `KMeans` nutritional clustering, and `cosine_similarity` ranking for Breakfast, Lunch, Evening Snacks, and Dinner.
- **Food Nutrition Explorer & Daily Food Log:** Search 13,972 foods, inspect per-100g & custom gram nutrition, and log meals with 7-day history in SQLite.
- **Security & Dual-Channel OTP:** `HttpOnly` session cookies, `X-Requested-With: fitwise` CSRF protection, SHA-256 hashed OTPs with 30s cooldown & 5-attempt limits, and Twilio SMS + SMTP Email integration.
- **Workout Journal, 50 Animated GIF Exercises (CC BY 4.0) & OpenCV Posture Tracker:** Optional computer-vision form tracking using OpenCV + MediaPipe PoseLandmarker.

## Setup & Run

### 1. Backend & Datasets
```powershell
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe backend\scripts\build_combined_foods.py
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend
```powershell
cd frontend
npm install
npm run build
npm run dev
```

### 3. Tests
```powershell
.\.venv\Scripts\python.exe -m pytest -q
```
