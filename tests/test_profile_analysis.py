from datetime import date, timedelta
import pytest
from fastapi.testclient import TestClient

from backend.calculations.body import (
    calculate_age,
    calculate_bmi,
    calculate_bmr,
    calculate_macros,
    calculate_target_calories,
    calculate_tdee,
    compute_body_analysis,
)
from backend.main import app

client = TestClient(app)
CSRF_HEADERS = {"X-Requested-With": "fitwise"}


# ============================================================================
# PURE CALCULATION UNIT TESTS
# ============================================================================

def test_calculate_age():
    ref_date = date(2026, 11, 24)
    assert calculate_age(date(2006, 11, 24), ref_date) == 20
    assert calculate_age(date(2006, 11, 25), ref_date) == 19
    assert calculate_age(date(2008, 12, 1), ref_date) == 17  # Minor


def test_calculate_bmi_adult():
    # 70 kg, 175 cm -> 70 / (1.75^2) = 22.86 -> 22.9 (Normal range)
    bmi, cat, note = calculate_bmi(175.0, 70.0, is_minor=False)
    assert bmi == 22.9
    assert cat == "Normal range"
    assert "not a complete measure" in note

    # Underweight: 45 kg, 170 cm -> 15.6
    bmi_under, cat_under, _ = calculate_bmi(170.0, 45.0, is_minor=False)
    assert cat_under == "Underweight"

    # Overweight: 80 kg, 170 cm -> 27.7
    bmi_over, cat_over, _ = calculate_bmi(170.0, 80.0, is_minor=False)
    assert cat_over == "Overweight"

    # Obese: 100 kg, 170 cm -> 34.6
    bmi_obese, cat_obese, _ = calculate_bmi(170.0, 100.0, is_minor=False)
    assert cat_obese == "Obese"


def test_calculate_bmi_minor():
    # Minor gets None for category
    bmi, cat, _ = calculate_bmi(160.0, 50.0, is_minor=True)
    assert bmi == 19.5
    assert cat is None


def test_calculate_bmr_mifflin_st_jeor():
    # Male: 10 * 70 + 6.25 * 175 - 5 * 25 + 5 = 700 + 1093.75 - 125 + 5 = 1673.75 -> 1674
    bmr_m = calculate_bmr(70.0, 175.0, 25, "male")
    assert bmr_m == 1674

    # Female: 10 * 60 + 6.25 * 165 - 5 * 25 - 161 = 600 + 1031.25 - 125 - 161 = 1345.25 -> 1345
    bmr_f = calculate_bmr(60.0, 165.0, 25, "female")
    assert bmr_f == 1345


def test_calculate_tdee():
    bmr = 1500
    assert calculate_tdee(bmr, "sedentary") == 1800      # 1500 * 1.2
    assert calculate_tdee(bmr, "light") == 2062          # 1500 * 1.375
    assert calculate_tdee(bmr, "moderate") == 2325       # 1500 * 1.55
    assert calculate_tdee(bmr, "very_active") == 2588    # 1500 * 1.725


def test_calculate_target_calories_and_minor_safety():
    bmr = 1500
    tdee = 2000

    # Minor always gets maintenance
    target_minor, reason_minor = calculate_target_calories(tdee, bmr, "fat_loss", is_minor=True)
    assert target_minor == 2000
    assert "under 18" in reason_minor

    # Adult fat loss: 15% deficit (2000 * 0.85 = 1700, above BMR 1500)
    target_fat_loss, reason_fat = calculate_target_calories(tdee, bmr, "fat_loss", is_minor=False)
    assert target_fat_loss == 1700
    assert "15% deficit" in reason_fat

    # Adult muscle gain: 10% surplus (2000 * 1.10 = 2200)
    target_gain, _ = calculate_target_calories(tdee, bmr, "muscle_gain", is_minor=False)
    assert target_gain == 2200


def test_calculate_macros():
    target_kcal = 2000
    weight_kg = 70.0
    protein_g, carbs_g, fat_g, fiber_g, water_l, reasons = calculate_macros(target_kcal, weight_kg, "muscle_gain")
    # Protein: 70 * 1.6 = 112 g
    assert protein_g == 112
    # Fat: 25% of 2000 = 500 kcal / 9 = 56 g
    assert fat_g == 56
    # Carbs: (2000 - 112*4 - 56*9) = 2000 - 448 - 504 = 1048 / 4 = 262 g
    assert carbs_g == 262
    # Fiber: 14 * 2 = 28 g
    assert fiber_g == 28
    # Water: 70 * 0.035 = 2.45 -> 2.5 L
    assert water_l == 2.5
    assert len(reasons) >= 4


# ============================================================================
# API INTEGRATION TESTS
# ============================================================================

def _register_and_get_cookie(email: str = "testuser@example.com") -> dict:
    reg_payload = {
        "name": "Profile Tester",
        "email": email,
        "password": "Password123!",
    }
    res = client.post("/api/auth/register", json=reg_payload, headers=CSRF_HEADERS)
    return res.cookies


def test_profile_lifecycle_and_analysis():
    cookies = _register_and_get_cookie("adult@example.com")

    # Initially, GET /api/profile returns 404
    get_res = client.get("/api/profile", cookies=cookies)
    assert get_res.status_code == 404

    # GET /api/analysis before profile returns 404
    analysis_before = client.get("/api/analysis", cookies=cookies)
    assert analysis_before.status_code == 404

    # PUT without CSRF header fails
    valid_profile = {
        "date_of_birth": "2000-05-15",
        "sex": "female",
        "height_cm": 165.0,
        "weight_kg": 60.0,
        "activity": "light",
        "goal": "fat_loss",
        "diet": "vegetarian",
        "restrictions": "No nuts",
        "experience": "beginner",
    }
    no_csrf = client.put("/api/profile", json=valid_profile, cookies=cookies)
    assert no_csrf.status_code == 403

    # Valid profile save
    save_res = client.put("/api/profile", json=valid_profile, cookies=cookies, headers=CSRF_HEADERS)
    assert save_res.status_code == 200
    data = save_res.json()
    assert data["sex"] == "female"
    assert data["height_cm"] == 165.0
    assert data["weight_kg"] == 60.0
    assert data["is_minor"] is False

    # GET /api/profile now returns the saved profile
    get_after = client.get("/api/profile", cookies=cookies)
    assert get_after.status_code == 200
    assert get_after.json()["restrictions"] == "No nuts"

    # GET /api/analysis returns computed values
    analysis_res = client.get("/api/analysis", cookies=cookies)
    assert analysis_res.status_code == 200
    analysis = analysis_res.json()
    assert analysis["bmi_category"] == "Normal range"
    assert analysis["is_minor"] is False
    assert analysis["target_kcal"] > 0
    assert analysis["protein_g"] > 0
    assert len(analysis["reasons"]) > 0


def test_minor_profile_and_analysis():
    cookies = _register_and_get_cookie("minor@example.com")

    # 16 years old
    dob_minor = (date.today() - timedelta(days=16 * 365 + 4)).isoformat()
    minor_payload = {
        "date_of_birth": dob_minor,
        "sex": "male",
        "height_cm": 172.0,
        "weight_kg": 62.0,
        "activity": "moderate",
        "goal": "fat_loss",  # Minor selects fat_loss, but system protects
        "diet": "non_vegetarian",
    }
    save_res = client.put("/api/profile", json=minor_payload, cookies=cookies, headers=CSRF_HEADERS)
    assert save_res.status_code == 200
    assert save_res.json()["is_minor"] is True

    analysis_res = client.get("/api/analysis", cookies=cookies)
    assert analysis_res.status_code == 200
    analysis = analysis_res.json()
    assert analysis["is_minor"] is True
    assert analysis["bmi_category"] is None
    # Target calories equals maintenance for minors (no deficit applied)
    assert analysis["target_kcal"] == analysis["maintenance_kcal"]


def test_profile_validation_rejects_out_of_range():
    cookies = _register_and_get_cookie("invalid@example.com")

    # Height too small (< 100)
    bad_height = {
        "date_of_birth": "2000-01-01",
        "sex": "male",
        "height_cm": 50.0,
        "weight_kg": 65.0,
        "activity": "light",
        "goal": "maintenance",
        "diet": "vegan",
    }
    res_h = client.put("/api/profile", json=bad_height, cookies=cookies, headers=CSRF_HEADERS)
    assert res_h.status_code == 422

    # Weight too large (> 300)
    bad_weight = {
        "date_of_birth": "2000-01-01",
        "sex": "male",
        "height_cm": 175.0,
        "weight_kg": 400.0,
        "activity": "light",
        "goal": "maintenance",
        "diet": "vegan",
    }
    res_w = client.put("/api/profile", json=bad_weight, cookies=cookies, headers=CSRF_HEADERS)
    assert res_w.status_code == 422
