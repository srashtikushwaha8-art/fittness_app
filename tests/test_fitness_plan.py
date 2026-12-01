from datetime import date
import pytest
from fastapi.testclient import TestClient

from backend.calculations.fitness_plan import build_fitness_plan
from backend.main import app

client = TestClient(app)
CSRF_HEADERS = {"X-Requested-With": "fitwise"}


def _register_and_get_cookie(email: str = "fitnesstester@example.com") -> dict:
    reg_payload = {
        "name": "Fitness Tester",
        "email": email,
        "password": "Password123!",
    }
    res = client.post("/api/auth/register", json=reg_payload, headers=CSRF_HEADERS)
    return res.cookies


# ============================================================================
# PURE LOGIC TESTS
# ============================================================================

def test_build_fitness_plan_beginner():
    plan = build_fitness_plan(goal="fat_loss", experience="beginner", is_minor=False)
    assert plan["level"] == "beginner"
    assert len(plan["week"]) == 7

    # Check rest days exist (safe volume for beginners)
    rest_days = [d for d in plan["week"] if d["is_rest"]]
    assert len(rest_days) >= 3

    # Check active days have exercises with form notes and muscles
    active_days = [d for d in plan["week"] if not d["is_rest"]]
    assert len(active_days) >= 3
    for d in active_days:
        assert len(d["exercises"]) >= 3
        for ex in d["exercises"]:
            assert ex["name"]
            assert ex["sets"] > 0
            assert ex["reps"]
            assert ex["notes"]
            assert ex["target_muscle"]
        assert len(d["reason"]) > 10


def test_build_fitness_plan_minor_protection():
    # If minor, level must be forced to beginner even if intermediate passed
    plan = build_fitness_plan(goal="muscle_gain", experience="intermediate", is_minor=True)
    assert plan["level"] == "beginner"
    assert plan["is_minor"] is True


def test_build_fitness_plan_today_selection():
    # Monday is 2026-11-23 (weekday = 0)
    monday_override = date(2026, 11, 23)
    plan_mon = build_fitness_plan(goal="fat_loss", experience="beginner", is_minor=False, today_override=monday_override)
    assert plan_mon["today"]["day"] == "Monday"

    # Tuesday is 2026-11-24 (weekday = 1)
    tue_override = date(2026, 11, 24)
    plan_tue = build_fitness_plan(goal="fat_loss", experience="beginner", is_minor=False, today_override=tue_override)
    assert plan_tue["today"]["day"] == "Tuesday"


# ============================================================================
# API INTEGRATION TESTS
# ============================================================================

def test_fitness_plan_api():
    cookies = _register_and_get_cookie("fituser@example.com")

    # Before creating profile, returns 404
    no_profile_res = client.get("/api/fitness-plan", cookies=cookies)
    assert no_profile_res.status_code == 404

    # Create profile (muscle_gain, intermediate)
    profile_payload = {
        "date_of_birth": "1997-06-20",
        "sex": "male",
        "height_cm": 178.0,
        "weight_kg": 74.0,
        "activity": "moderate",
        "goal": "muscle_gain",
        "diet": "non_vegetarian",
        "experience": "intermediate",
    }
    client.put("/api/profile", json=profile_payload, cookies=cookies, headers=CSRF_HEADERS)

    # Now fitness-plan returns 200
    res = client.get("/api/fitness-plan", cookies=cookies)
    assert res.status_code == 200
    data = res.json()
    assert data["level"] == "intermediate"
    assert data["goal"] == "muscle_gain"
    assert len(data["week"]) == 7
    assert data["today"]["day"]
    assert "focus" in data["today"]

