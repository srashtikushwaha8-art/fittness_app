from fastapi.testclient import TestClient

from backend.main import app
from backend.services.pose_analyzer import (
    ExerciseSessionTracker,
    calculate_angle,
    calculate_torso_inclination,
)


client = TestClient(app)


def _squat_angles(knee: int, hip: int = 160, torso: int = 12, diff: int = 0) -> dict:
    return {
        "left_knee": knee,
        "right_knee": knee + diff,
        "left_hip": hip,
        "right_hip": hip,
        "left_elbow": 165,
        "right_elbow": 165,
        "shoulder_angle": 25,
        "torso_inclination": torso,
    }


def test_angle_math():
    assert round(calculate_angle((0, 1), (0, 0), (1, 0))) == 90
    assert round(calculate_angle((-1, 0), (0, 0), (1, 0))) == 180
    # Vertical upright torso: mid_hip (0.5, 0.8), mid_shoulder (0.5, 0.4) -> 0 deg
    assert round(calculate_torso_inclination((0.5, 0.4), (0.5, 0.8))) == 0


def test_squat_complete_cycle_and_incomplete_rejection():
    tracker = ExerciseSessionTracker(exercise="squats", ema_alpha=1.0)

    # Incomplete dip: 170 -> 130 -> 170 (should NOT count)
    tracker.process_angles(_squat_angles(170), 95, now_perf=1.0)
    tracker.process_angles(_squat_angles(130), 95, now_perf=1.1)
    res_inc = tracker.process_angles(_squat_angles(170), 95, now_perf=1.2)
    assert res_inc["rep_count"] == 0
    assert any("deeper" in fb["text"].lower() for fb in res_inc["feedback"])

    # Full squat cycle: STANDING -> DESCENDING -> BOTTOM -> ASCENDING -> COMPLETED REP
    tracker.process_angles(_squat_angles(170), 95, now_perf=3.5)
    s1 = tracker.process_angles(_squat_angles(135, hip=120, torso=20), 95, now_perf=3.6)
    assert s1["state"] == "DESCENDING"

    s2 = tracker.process_angles(_squat_angles(95, hip=85, torso=25), 95, now_perf=3.7)
    assert s2["state"] == "BOTTOM"

    s3 = tracker.process_angles(_squat_angles(130, hip=125, torso=20), 95, now_perf=3.8)
    assert s3["state"] == "ASCENDING"

    s4 = tracker.process_angles(_squat_angles(168, hip=170, torso=10), 95, now_perf=3.9)
    assert s4["state"] == "COMPLETED REP"
    assert s4["rep_count"] == 1
    assert s4["correct_reps"] == 1


def test_squat_low_visibility_and_torso_feedback():
    tracker = ExerciseSessionTracker(exercise="squats", ema_alpha=1.0)
    low = tracker.process_angles(_squat_angles(170), visibility_pct=35, now_perf=1.0)
    assert low["status"] == "LOW VISIBILITY"
    assert low["feedback"][0]["color"] == "orange"

    lean = tracker.process_angles(_squat_angles(120, torso=55), visibility_pct=92, now_perf=1.1)
    assert any(fb["color"] == "red" and "back straight" in fb["text"].lower() for fb in lean["feedback"])


def test_remaining_four_exercises_count_reps():
    # Bicep curls
    curls = ExerciseSessionTracker(exercise="bicep_curls", ema_alpha=1.0)
    for ang, t in [(165, 1.0), (110, 1.1), (45, 1.2), (100, 1.3), (160, 1.4)]:
        res = curls.process_angles(
            {
                "left_knee": 175, "right_knee": 175,
                "left_hip": 175, "right_hip": 175,
                "left_elbow": ang, "right_elbow": ang,
                "shoulder_angle": 20, "torso_inclination": 8,
            },
            95,
            now_perf=t,
        )
    assert res["rep_count"] == 1

    # Push-ups
    push = ExerciseSessionTracker(exercise="pushups", ema_alpha=1.0)
    for ang, t in [(168, 1.0), (125, 1.1), (88, 1.2), (125, 1.3), (162, 1.4)]:
        res = push.process_angles(
            {
                "left_knee": 175, "right_knee": 175,
                "left_hip": 170, "right_hip": 170,
                "left_elbow": ang, "right_elbow": ang,
                "shoulder_angle": 50, "torso_inclination": 75,
            },
            95,
            now_perf=t,
        )
    assert res["rep_count"] == 1

    # Lunges
    lunge = ExerciseSessionTracker(exercise="lunges", ema_alpha=1.0)
    for ang, t in [(170, 1.0), (130, 1.1), (95, 1.2), (130, 1.3), (165, 1.4)]:
        res = lunge.process_angles(
            {
                "left_knee": ang, "right_knee": 165,
                "left_hip": 130, "right_hip": 150,
                "left_elbow": 160, "right_elbow": 160,
                "shoulder_angle": 20, "torso_inclination": 12,
            },
            95,
            now_perf=t,
        )
    assert res["rep_count"] == 1

    # Shoulder press
    press = ExerciseSessionTracker(exercise="shoulder_press", ema_alpha=1.0)
    for ang, t in [(85, 1.0), (125, 1.1), (168, 1.2), (125, 1.3), (88, 1.4)]:
        res = press.process_angles(
            {
                "left_knee": 175, "right_knee": 175,
                "left_hip": 175, "right_hip": 175,
                "left_elbow": ang, "right_elbow": ang,
                "shoulder_angle": 140, "torso_inclination": 8,
            },
            95,
            now_perf=t,
        )
    assert res["rep_count"] == 1


def test_posture_status_ws_and_session_persistence():
    status = client.get("/api/posture/status")
    assert status.status_code == 200
    assert len(status.json()["exercises"]) == 10

    with client.websocket_connect("/api/posture/ws") as ws:
        ws.send_json({"action": "config", "exercise": "squats"})
        ack = ws.receive_json()
        assert ack["type"] == "config_ack"
        assert ack["exercise"] == "squats"

        ws.send_json({"action": "reset"})
        rack = ws.receive_json()
        assert rack["type"] == "reset_ack"
        assert rack["rep_count"] == 0

    saved = client.post(
        "/api/posture/sessions",
        headers={"X-Requested-With": "fitwise"},
        json={
            "exercise": "squats",
            "total_reps": 10,
            "correct_reps": 8,
            "incorrect_reps": 2,
            "duration_sec": 75,
            "avg_visibility": 94.5,
            "avg_fps": 24.0,
            "detected_issues": [{"issue": "Go a little deeper.", "count": 2}],
        },
    )
    assert saved.status_code == 200
    body = saved.json()
    assert body["exercise_label"] == "SQUAT"
    assert body["total_reps"] == 10

    listed = client.get("/api/posture/sessions")
    assert listed.status_code == 200
    assert any(s["id"] == body["id"] for s in listed.json()["sessions"])


def test_additional_five_cv_exercises():
    # Plank (5-second hold counts 1 interval rep)
    plank = ExerciseSessionTracker(exercise="plank", ema_alpha=1.0)
    plank_angles = {
        "left_knee": 170, "right_knee": 170,
        "left_hip": 168, "right_hip": 168,
        "left_elbow": 90, "right_elbow": 90,
        "shoulder_angle": 75, "torso_inclination": 80,
    }
    plank.process_angles(plank_angles, 95, now_perf=1.0)
    res_plank = plank.process_angles(plank_angles, 95, now_perf=6.2)
    assert res_plank["rep_count"] == 1

    # Deadlift
    dl = ExerciseSessionTracker(exercise="deadlift", ema_alpha=1.0)
    for hip, t in [(170, 1.0), (130, 1.1), (95, 1.2), (130, 1.3), (168, 1.4)]:
        res_dl = dl.process_angles(
            {
                "left_knee": 150, "right_knee": 150,
                "left_hip": hip, "right_hip": hip,
                "left_elbow": 170, "right_elbow": 170,
                "shoulder_angle": 20, "torso_inclination": 35,
            },
            95,
            now_perf=t,
        )
    assert res_dl["rep_count"] == 1

    # Jumping Jacks
    jj = ExerciseSessionTracker(exercise="jumping_jacks", ema_alpha=1.0)
    for sh, t in [(25, 1.0), (80, 1.1), (145, 1.2), (90, 1.3), (30, 1.4)]:
        res_jj = jj.process_angles(
            {
                "left_knee": 175, "right_knee": 175,
                "left_hip": 175, "right_hip": 175,
                "left_elbow": 165, "right_elbow": 165,
                "shoulder_angle": sh, "torso_inclination": 5,
            },
            95,
            now_perf=t,
        )
    assert res_jj["rep_count"] == 1

    # Crunches
    cr = ExerciseSessionTracker(exercise="crunches", ema_alpha=1.0)
    for hip, t in [(145, 1.0), (110, 1.1), (82, 1.2), (112, 1.3), (140, 1.4)]:
        res_cr = cr.process_angles(
            {
                "left_knee": 90, "right_knee": 90,
                "left_hip": hip, "right_hip": hip,
                "left_elbow": 80, "right_elbow": 80,
                "shoulder_angle": 45, "torso_inclination": 50,
            },
            95,
            now_perf=t,
        )
    assert res_cr["rep_count"] == 1

    # Lateral Raises
    lr = ExerciseSessionTracker(exercise="lateral_raises", ema_alpha=1.0)
    for sh, t in [(20, 1.0), (55, 1.1), (85, 1.2), (55, 1.3), (25, 1.4)]:
        res_lr = lr.process_angles(
            {
                "left_knee": 175, "right_knee": 175,
                "left_hip": 175, "right_hip": 175,
                "left_elbow": 165, "right_elbow": 165,
                "shoulder_angle": sh, "torso_inclination": 8,
            },
            95,
            now_perf=t,
        )
    assert res_lr["rep_count"] == 1
