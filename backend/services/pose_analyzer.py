"""Real-time MediaPipe + OpenCV pose analysis and exercise state-machine engine."""

from __future__ import annotations

import math
import time
from collections import deque
from dataclasses import dataclass, field
from pathlib import Path
from typing import Deque, Dict, List, Optional, Tuple

try:
    import cv2
    import numpy as np
    CV2_AVAILABLE = True
except ImportError:
    cv2 = None
    np = None
    CV2_AVAILABLE = False

_MODEL_PATH = Path(__file__).resolve().parent.parent / "assets" / "pose_landmarker_lite.task"

try:
    import mediapipe as mp
    from mediapipe.tasks.python import BaseOptions
    from mediapipe.tasks.python.vision import PoseLandmarker, PoseLandmarkerOptions, RunningMode
    MP_AVAILABLE = True
except ImportError:
    mp = None
    BaseOptions = None
    PoseLandmarker = None
    PoseLandmarkerOptions = None
    RunningMode = None
    MP_AVAILABLE = False


# 17 key indices mapped from MediaPipe 33-point PoseLandmarker
MP_KEY_INDICES = [
    0,   # 0 nose
    2,   # 1 left eye
    5,   # 2 right eye
    7,   # 3 left ear
    8,   # 4 right ear
    11,  # 5 left shoulder
    12,  # 6 right shoulder
    13,  # 7 left elbow
    14,  # 8 right elbow
    15,  # 9 left wrist
    16,  # 10 right wrist
    23,  # 11 left hip
    24,  # 12 right hip
    25,  # 13 left knee
    26,  # 14 right knee
    27,  # 15 left ankle
    28,  # 16 right ankle
]

# Body joints used to compute pose visibility percentage (shoulders, elbows, wrists, hips, knees, ankles)
BODY_VISIBILITY_INDICES = [11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28]

SUPPORTED_EXERCISES = {
    "squats": "SQUAT",
    "bicep_curls": "BICEP CURL",
    "pushups": "PUSH-UP",
    "lunges": "LUNGE",
    "shoulder_press": "SHOULDER PRESS",
    "plank": "PLANK",
    "deadlift": "DEADLIFT",
    "jumping_jacks": "JUMPING JACK",
    "crunches": "CRUNCH",
    "lateral_raises": "LATERAL RAISE",
}


def normalize_exercise_id(exercise: str) -> str:
    ex = (exercise or "squats").strip().lower().replace("-", "_").replace(" ", "_")
    aliases = {
        "squat": "squats",
        "squats": "squats",
        "leg_beg": "squats",
        "bicep_curl": "bicep_curls",
        "bicep_curls": "bicep_curls",
        "curls": "bicep_curls",
        "arm_beg": "bicep_curls",
        "pushup": "pushups",
        "pushups": "pushups",
        "push_up": "pushups",
        "push_ups": "pushups",
        "chest_beg": "pushups",
        "lunge": "lunges",
        "lunges": "lunges",
        "shoulder_press": "shoulder_press",
        "press": "shoulder_press",
        "plank": "plank",
        "deadlift": "deadlift",
        "deadlifts": "deadlift",
        "jumping_jack": "jumping_jacks",
        "jumping_jacks": "jumping_jacks",
        "crunch": "crunches",
        "crunches": "crunches",
        "situps": "crunches",
        "abs_beg": "crunches",
        "lateral_raise": "lateral_raises",
        "lateral_raises": "lateral_raises",
    }
    return aliases.get(ex, "squats")


_LANDMARKER = None


def get_landmarker():
    global _LANDMARKER
    if _LANDMARKER is None and MP_AVAILABLE and _MODEL_PATH.exists():
        options = PoseLandmarkerOptions(
            base_options=BaseOptions(model_asset_path=str(_MODEL_PATH)),
            running_mode=RunningMode.IMAGE,
            num_poses=1,
            min_pose_detection_confidence=0.45,
            min_pose_presence_confidence=0.45,
        )
        _LANDMARKER = PoseLandmarker.create_from_options(options)
    return _LANDMARKER


def is_cv_ready() -> Dict[str, bool]:
    model_ready = _MODEL_PATH.exists()
    return {
        "cv2": CV2_AVAILABLE,
        "mediapipe": MP_AVAILABLE and model_ready,
        "ready": CV2_AVAILABLE and MP_AVAILABLE and model_ready,
    }


def calculate_angle(a: Tuple[float, float], b: Tuple[float, float], c: Tuple[float, float]) -> float:
    """Compute interior angle ABC in degrees (0-180)."""
    ba = (a[0] - b[0], a[1] - b[1])
    bc = (c[0] - b[0], c[1] - b[1])
    dot = ba[0] * bc[0] + ba[1] * bc[1]
    mag1 = math.hypot(*ba)
    mag2 = math.hypot(*bc)
    if mag1 * mag2 == 0:
        return 180.0
    cos_val = max(-1.0, min(1.0, dot / (mag1 * mag2)))
    return math.degrees(math.acos(cos_val))


def calculate_torso_inclination(
    mid_shoulder: Tuple[float, float],
    mid_hip: Tuple[float, float],
) -> float:
    """Angle in degrees between torso (hip -> shoulder) and vertical upward vector (0, -1)."""
    vx = mid_shoulder[0] - mid_hip[0]
    vy = mid_shoulder[1] - mid_hip[1]
    mag = math.hypot(vx, vy)
    if mag == 0:
        return 0.0
    # Vertical up in image coordinates is (0, -1)
    cos_val = max(-1.0, min(1.0, (-vy) / mag))
    return math.degrees(math.acos(cos_val))


def _side_vis(lm, indices: List[int]) -> float:
    vals = [float(getattr(lm[i], "visibility", 0.0) or 0.0) for i in indices]
    return sum(vals) / len(vals) if vals else 0.0


def extract_joint_angles(lm) -> Dict[str, int]:
    """Compute bilateral joint angles and torso inclination from 33 MediaPipe landmarks.

    When one side is occluded (side-view camera), mirrors the clearly visible side's
    angle so occluded landmarks do not corrupt rep-counting averages.
    """
    l_sh = (lm[11].x, lm[11].y)
    r_sh = (lm[12].x, lm[12].y)
    l_el = (lm[13].x, lm[13].y)
    r_el = (lm[14].x, lm[14].y)
    l_wr = (lm[15].x, lm[15].y)
    r_wr = (lm[16].x, lm[16].y)
    l_hip = (lm[23].x, lm[23].y)
    r_hip = (lm[24].x, lm[24].y)
    l_knee = (lm[25].x, lm[25].y)
    r_knee = (lm[26].x, lm[26].y)
    l_ank = (lm[27].x, lm[27].y)
    r_ank = (lm[28].x, lm[28].y)

    mid_sh = ((l_sh[0] + r_sh[0]) / 2.0, (l_sh[1] + r_sh[1]) / 2.0)
    mid_hip = ((l_hip[0] + r_hip[0]) / 2.0, (l_hip[1] + r_hip[1]) / 2.0)

    l_knee_ang = calculate_angle(l_hip, l_knee, l_ank)
    r_knee_ang = calculate_angle(r_hip, r_knee, r_ank)
    l_hip_ang = calculate_angle(l_sh, l_hip, l_knee)
    r_hip_ang = calculate_angle(r_sh, r_hip, r_knee)
    l_elbow_ang = calculate_angle(l_sh, l_el, l_wr)
    r_elbow_ang = calculate_angle(r_sh, r_el, r_wr)
    l_sh_ang = calculate_angle(l_hip, l_sh, l_el)
    r_sh_ang = calculate_angle(r_hip, r_sh, r_el)
    torso_inc = calculate_torso_inclination(mid_sh, mid_hip)

    l_leg_vis = _side_vis(lm, [23, 25, 27])
    r_leg_vis = _side_vis(lm, [24, 26, 28])
    if l_leg_vis >= 0.5 and r_leg_vis < 0.4:
        r_knee_ang = l_knee_ang
        r_hip_ang = l_hip_ang
    elif r_leg_vis >= 0.5 and l_leg_vis < 0.4:
        l_knee_ang = r_knee_ang
        l_hip_ang = r_hip_ang

    l_arm_vis = _side_vis(lm, [11, 13, 15])
    r_arm_vis = _side_vis(lm, [12, 14, 16])
    if l_arm_vis >= 0.5 and r_arm_vis < 0.4:
        r_elbow_ang = l_elbow_ang
        r_sh_ang = l_sh_ang
    elif r_arm_vis >= 0.5 and l_arm_vis < 0.4:
        l_elbow_ang = r_elbow_ang
        l_sh_ang = r_sh_ang

    return {
        "left_knee": int(round(l_knee_ang)),
        "right_knee": int(round(r_knee_ang)),
        "left_hip": int(round(l_hip_ang)),
        "right_hip": int(round(r_hip_ang)),
        "left_elbow": int(round(l_elbow_ang)),
        "right_elbow": int(round(r_elbow_ang)),
        "shoulder_angle": int(round((l_sh_ang + r_sh_ang) / 2.0)),
        "torso_inclination": int(round(torso_inc)),
    }


def compute_visibility_pct(lm, exercise: str = "squats") -> int:
    ex = normalize_exercise_id(exercise)
    if ex in ("bicep_curls", "shoulder_press", "lateral_raises"):
        left = _side_vis(lm, [11, 13, 15])
        right = _side_vis(lm, [12, 14, 16])
    elif ex in ("crunches", "deadlift"):
        left = _side_vis(lm, [11, 23, 25])
        right = _side_vis(lm, [12, 24, 26])
    else:
        left = _side_vis(lm, [11, 13, 23, 25])
        right = _side_vis(lm, [12, 14, 24, 26])
    return int(round(max(left, right) * 100.0))


@dataclass
class SquatThresholds:
    min_visibility_pct: int = 40
    stand_knee_min: float = 150.0
    descend_knee_max: float = 145.0
    bottom_knee_max: float = 122.0
    ascend_knee_min: float = 128.0
    max_torso_lean_deg: float = 42.0
    max_knee_asymmetry_deg: float = 22.0


@dataclass
class ExerciseSessionTracker:
    """Stateful per-session analyzer with angle smoothing, hysteresis, and metrics."""

    exercise: str = "squats"
    squat_thresholds: SquatThresholds = field(default_factory=SquatThresholds)
    ema_alpha: float = 0.45

    state: str = "STANDING"
    rep_count: int = 0
    correct_reps: int = 0
    incorrect_reps: int = 0
    reached_bottom: bool = False
    min_angle_in_rep: float = 180.0
    max_angle_in_rep: float = 0.0
    max_torso_lean_in_rep: float = 0.0
    max_asymmetry_in_rep: float = 0.0
    rep_had_issue: bool = False
    incomplete_warning_until: float = 0.0
    rep_completed_until: float = 0.0

    smoothed_angles: Dict[str, float] = field(default_factory=dict)
    frame_timestamps: Deque[float] = field(default_factory=lambda: deque(maxlen=30))
    fps_history: List[float] = field(default_factory=list)
    visibility_history: List[int] = field(default_factory=list)
    issue_counts: Dict[str, int] = field(default_factory=dict)
    started_at: float = field(default_factory=time.time)

    def reset(self, exercise: Optional[str] = None) -> None:
        if exercise is not None:
            self.exercise = normalize_exercise_id(exercise)
        self.state = "STANDING"
        self.rep_count = 0
        self.correct_reps = 0
        self.incorrect_reps = 0
        self.reached_bottom = False
        self.min_angle_in_rep = 180.0
        self.max_angle_in_rep = 0.0
        self.max_torso_lean_in_rep = 0.0
        self.max_asymmetry_in_rep = 0.0
        self.rep_had_issue = False
        self.incomplete_warning_until = 0.0
        self.rep_completed_until = 0.0
        self.smoothed_angles.clear()
        self.frame_timestamps.clear()
        self.fps_history.clear()
        self.visibility_history.clear()
        self.issue_counts.clear()
        self.started_at = time.time()

    def _smooth(self, raw_angles: Dict[str, int]) -> Dict[str, int]:
        smoothed_int: Dict[str, int] = {}
        for k, val in raw_angles.items():
            prev = self.smoothed_angles.get(k)
            if prev is None:
                cur = float(val)
            else:
                cur = self.ema_alpha * float(val) + (1.0 - self.ema_alpha) * prev
            self.smoothed_angles[k] = cur
            smoothed_int[k] = int(round(cur))
        return smoothed_int

    def _record_issue(self, text: str) -> None:
        self.issue_counts[text] = self.issue_counts.get(text, 0) + 1

    def _update_fps(self, now: Optional[float] = None) -> int:
        ts = now if now is not None else time.perf_counter()
        self.frame_timestamps.append(ts)
        if len(self.frame_timestamps) < 2:
            return 0
        elapsed = self.frame_timestamps[-1] - self.frame_timestamps[0]
        if elapsed <= 0:
            return 0
        fps = (len(self.frame_timestamps) - 1) / elapsed
        self.fps_history.append(fps)
        return int(round(fps))

    def process_angles(
        self,
        raw_angles: Dict[str, int],
        visibility_pct: int,
        now_perf: Optional[float] = None,
    ) -> dict:
        """Run smoothing, state machine, rep counting, and live feedback on joint angles."""
        now = now_perf if now_perf is not None else time.perf_counter()
        fps = self._update_fps(now)
        self.visibility_history.append(visibility_pct)

        angles = self._smooth(raw_angles)

        # Low visibility guard (orange warning)
        if visibility_pct < self.squat_thresholds.min_visibility_pct:
            return {
                "exercise": self.exercise,
                "exercise_label": SUPPORTED_EXERCISES.get(self.exercise, "SQUAT"),
                "fps": fps,
                "visibility_pct": visibility_pct,
                "rep_count": self.rep_count,
                "correct_reps": self.correct_reps,
                "incorrect_reps": self.incorrect_reps,
                "state": self.state,
                "status": "LOW VISIBILITY",
                "depth_pct": 0,
                "angles": angles,
                "feedback": [
                    {
                        "type": "warn",
                        "color": "orange",
                        "text": "Low visibility: Step back / adjust camera.",
                    }
                ],
                "summary": self.get_summary(),
            }

        if self.exercise == "squats":
            feedback, depth_pct = self._step_squats(angles, now)
        elif self.exercise == "bicep_curls":
            feedback, depth_pct = self._step_bicep_curls(angles, now)
        elif self.exercise == "pushups":
            feedback, depth_pct = self._step_pushups(angles, now)
        elif self.exercise == "lunges":
            feedback, depth_pct = self._step_lunges(angles, now)
        elif self.exercise == "shoulder_press":
            feedback, depth_pct = self._step_shoulder_press(angles, now)
        elif self.exercise == "plank":
            feedback, depth_pct = self._step_plank(angles, now)
        elif self.exercise == "deadlift":
            feedback, depth_pct = self._step_deadlift(angles, now)
        elif self.exercise == "jumping_jacks":
            feedback, depth_pct = self._step_jumping_jacks(angles, now)
        elif self.exercise == "crunches":
            feedback, depth_pct = self._step_crunches(angles, now)
        elif self.exercise == "lateral_raises":
            feedback, depth_pct = self._step_lateral_raises(angles, now)
        else:
            feedback, depth_pct = self._step_squats(angles, now)

        return {
            "exercise": self.exercise,
            "exercise_label": SUPPORTED_EXERCISES.get(self.exercise, "SQUAT"),
            "fps": fps,
            "visibility_pct": visibility_pct,
            "rep_count": self.rep_count,
            "correct_reps": self.correct_reps,
            "incorrect_reps": self.incorrect_reps,
            "state": self.state,
            "status": "TRACKING",
            "depth_pct": depth_pct,
            "angles": angles,
            "feedback": feedback,
            "summary": self.get_summary(),
        }

    def _step_squats(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        th = self.squat_thresholds
        avg_knee = (angles["left_knee"] + angles["right_knee"]) / 2.0
        knee_diff = abs(angles["left_knee"] - angles["right_knee"])
        torso_lean = angles["torso_inclination"]

        # Depth bar 0% at >=165 deg, 100% at <=90 deg
        depth_pct = int(max(0, min(100, round((165.0 - avg_knee) / (165.0 - 90.0) * 100.0))))

        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if avg_knee < th.descend_knee_max:
                self.state = "DESCENDING"
                self.reached_bottom = False
                self.min_angle_in_rep = avg_knee
                self.max_torso_lean_in_rep = torso_lean
                self.max_asymmetry_in_rep = knee_diff
                self.rep_had_issue = False
        elif self.state == "DESCENDING":
            self.min_angle_in_rep = min(self.min_angle_in_rep, avg_knee)
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            self.max_asymmetry_in_rep = max(self.max_asymmetry_in_rep, knee_diff)

            if avg_knee <= th.bottom_knee_max:
                self.state = "BOTTOM"
                self.reached_bottom = True
            elif avg_knee >= th.stand_knee_min:
                # Returned without hitting bottom depth -> incomplete rep
                self.state = "STANDING"
                if self.min_angle_in_rep < 140.0:
                    self.incomplete_warning_until = now + 2.0
                    self._record_issue("Go a little deeper.")
        elif self.state == "BOTTOM":
            self.min_angle_in_rep = min(self.min_angle_in_rep, avg_knee)
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            self.max_asymmetry_in_rep = max(self.max_asymmetry_in_rep, knee_diff)
            if avg_knee > th.ascend_knee_min:
                self.state = "ASCENDING"
        elif self.state == "ASCENDING":
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            self.max_asymmetry_in_rep = max(self.max_asymmetry_in_rep, knee_diff)
            if avg_knee >= th.stand_knee_min and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.rep_completed_until = now + 1.8
                if self.max_torso_lean_in_rep > th.max_torso_lean_deg:
                    self.rep_had_issue = True
                    self._record_issue("Keep your back straight.")
                if self.max_asymmetry_in_rep > th.max_knee_asymmetry_deg:
                    self.rep_had_issue = True
                    self._record_issue("Maintain your balance.")
                if self.rep_had_issue:
                    self.incorrect_reps += 1
                else:
                    self.correct_reps += 1
                self.reached_bottom = False
            elif avg_knee <= th.bottom_knee_max:
                self.state = "BOTTOM"

        # Real-time posture feedback
        if torso_lean > th.max_torso_lean_deg:
            feedback.append({"type": "error", "color": "red", "text": "Keep your back straight."})
        if knee_diff > th.max_knee_asymmetry_deg:
            feedback.append({"type": "error", "color": "red", "text": "Maintain your balance."})
        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Go a little deeper."})
        if self.state in ("DESCENDING", "BOTTOM") and avg_knee > th.bottom_knee_max and avg_knee < 135:
            feedback.append({"type": "warn", "color": "orange", "text": "Go a little deeper."})

        if now < self.rep_completed_until:
            feedback.insert(
                0,
                {
                    "type": "good",
                    "color": "green",
                    "text": "Repetition completed. Excellent squat!"
                    if not self.rep_had_issue
                    else "Repetition completed.",
                },
            )
        elif not feedback:
            if self.state == "BOTTOM":
                feedback.append({"type": "good", "color": "green", "text": "Excellent squat!"})
            elif self.state == "STANDING":
                feedback.append({"type": "good", "color": "green", "text": "Stand straight."})
            else:
                feedback.append({"type": "good", "color": "green", "text": "Controlled movement — keep going."})

        return feedback, depth_pct

    def _step_bicep_curls(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        # Track the actively curling arm (supports both single-arm and two-arm curls)
        active_elbow = float(min(angles["left_elbow"], angles["right_elbow"]))
        torso_lean = angles["torso_inclination"]
        depth_pct = int(max(0, min(100, round((160.0 - active_elbow) / (160.0 - 50.0) * 100.0))))
        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if active_elbow < 130.0:
                self.state = "DESCENDING"
                self.reached_bottom = False
                self.min_angle_in_rep = active_elbow
                self.max_torso_lean_in_rep = torso_lean
                self.rep_had_issue = False
        elif self.state == "DESCENDING":
            self.min_angle_in_rep = min(self.min_angle_in_rep, active_elbow)
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            if active_elbow <= 72.0:
                self.state = "BOTTOM"
                self.reached_bottom = True
            elif active_elbow >= 140.0:
                self.state = "STANDING"
                if self.min_angle_in_rep < 115.0:
                    self.incomplete_warning_until = now + 2.0
                    self._record_issue("Curl all the way up.")
        elif self.state == "BOTTOM":
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            if active_elbow > 82.0:
                self.state = "ASCENDING"
        elif self.state == "ASCENDING":
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            if active_elbow >= 132.0 and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.rep_completed_until = now + 1.8
                if self.max_torso_lean_in_rep > 22.0:
                    self.rep_had_issue = True
                    self._record_issue("Keep your back straight.")
                if self.rep_had_issue:
                    self.incorrect_reps += 1
                else:
                    self.correct_reps += 1
                self.reached_bottom = False

        if torso_lean > 22.0:
            feedback.append({"type": "error", "color": "red", "text": "Keep your back straight — avoid swinging."})
        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Curl higher for a full repetition."})
        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "Repetition completed."})
        elif not feedback:
            feedback.append(
                {
                    "type": "good",
                    "color": "green",
                    "text": "Peak contraction!" if self.state == "BOTTOM" else "Controlled bicep curl.",
                }
            )
        return feedback, depth_pct

    def _step_pushups(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        avg_elbow = (angles["left_elbow"] + angles["right_elbow"]) / 2.0
        avg_hip = (angles["left_hip"] + angles["right_hip"]) / 2.0
        depth_pct = int(max(0, min(100, round((165.0 - avg_elbow) / (165.0 - 85.0) * 100.0))))
        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if avg_elbow < 142.0:
                self.state = "DESCENDING"
                self.reached_bottom = False
                self.min_angle_in_rep = avg_elbow
                self.rep_had_issue = False
        elif self.state == "DESCENDING":
            self.min_angle_in_rep = min(self.min_angle_in_rep, avg_elbow)
            if avg_hip < 148.0:
                self.rep_had_issue = True
            if avg_elbow <= 98.0:
                self.state = "BOTTOM"
                self.reached_bottom = True
            elif avg_elbow >= 155.0:
                self.state = "STANDING"
                if self.min_angle_in_rep < 135.0:
                    self.incomplete_warning_until = now + 2.0
                    self._record_issue("Go a little deeper.")
        elif self.state == "BOTTOM":
            if avg_elbow > 110.0:
                self.state = "ASCENDING"
        elif self.state == "ASCENDING":
            if avg_elbow >= 152.0 and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.rep_completed_until = now + 1.8
                if self.rep_had_issue:
                    self.incorrect_reps += 1
                    self._record_issue("Keep hips aligned.")
                else:
                    self.correct_reps += 1
                self.reached_bottom = False

        if avg_hip < 148.0:
            feedback.append({"type": "error", "color": "red", "text": "Keep your back straight — avoid hip sag."})
        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Go a little deeper."})
        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "Repetition completed."})
        elif not feedback:
            feedback.append({"type": "good", "color": "green", "text": "Solid plank & push-up form."})
        return feedback, depth_pct

    def _step_lunges(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        lead_knee = min(angles["left_knee"], angles["right_knee"])
        torso_lean = angles["torso_inclination"]
        depth_pct = int(max(0, min(100, round((165.0 - lead_knee) / (165.0 - 90.0) * 100.0))))
        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if lead_knee < 145.0:
                self.state = "DESCENDING"
                self.reached_bottom = False
                self.min_angle_in_rep = lead_knee
                self.max_torso_lean_in_rep = torso_lean
                self.rep_had_issue = False
        elif self.state == "DESCENDING":
            self.min_angle_in_rep = min(self.min_angle_in_rep, lead_knee)
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            if lead_knee <= 105.0:
                self.state = "BOTTOM"
                self.reached_bottom = True
            elif lead_knee >= 158.0:
                self.state = "STANDING"
                if self.min_angle_in_rep < 138.0:
                    self.incomplete_warning_until = now + 2.0
                    self._record_issue("Go a little deeper.")
        elif self.state == "BOTTOM":
            if lead_knee > 118.0:
                self.state = "ASCENDING"
        elif self.state == "ASCENDING":
            if lead_knee >= 156.0 and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.rep_completed_until = now + 1.8
                if self.max_torso_lean_in_rep > 32.0:
                    self.rep_had_issue = True
                    self._record_issue("Keep your back straight.")
                if self.rep_had_issue:
                    self.incorrect_reps += 1
                else:
                    self.correct_reps += 1
                self.reached_bottom = False

        if torso_lean > 32.0:
            feedback.append({"type": "error", "color": "red", "text": "Keep your back straight."})
        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Go a little deeper."})
        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "Repetition completed."})
        elif not feedback:
            feedback.append({"type": "good", "color": "green", "text": "Maintain your balance — controlled lunge."})
        return feedback, depth_pct

    def _step_shoulder_press(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        avg_elbow = (angles["left_elbow"] + angles["right_elbow"]) / 2.0
        torso_lean = angles["torso_inclination"]
        depth_pct = int(max(0, min(100, round((avg_elbow - 80.0) / (165.0 - 80.0) * 100.0))))
        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if avg_elbow > 112.0:
                self.state = "ASCENDING"
                self.reached_bottom = False
                self.max_angle_in_rep = avg_elbow
                self.max_torso_lean_in_rep = torso_lean
                self.rep_had_issue = False
        elif self.state == "ASCENDING":
            self.max_angle_in_rep = max(self.max_angle_in_rep, avg_elbow)
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            if avg_elbow >= 156.0:
                self.state = "BOTTOM"  # Top lockout
                self.reached_bottom = True
            elif avg_elbow <= 95.0:
                self.state = "STANDING"
                if self.max_angle_in_rep > 120.0:
                    self.incomplete_warning_until = now + 2.0
                    self._record_issue("Press fully overhead.")
        elif self.state == "BOTTOM":
            if avg_elbow < 142.0:
                self.state = "DESCENDING"
        elif self.state == "DESCENDING":
            if avg_elbow <= 95.0 and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.rep_completed_until = now + 1.8
                if self.max_torso_lean_in_rep > 22.0:
                    self.rep_had_issue = True
                    self._record_issue("Keep your back straight.")
                if self.rep_had_issue:
                    self.incorrect_reps += 1
                else:
                    self.correct_reps += 1
                self.reached_bottom = False

        if torso_lean > 22.0:
            feedback.append({"type": "error", "color": "red", "text": "Keep your back straight — avoid arching."})
        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Press fully overhead."})
        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "Repetition completed."})
        elif not feedback:
            feedback.append({"type": "good", "color": "green", "text": "Strong overhead press."})
        return feedback, depth_pct

    def _step_plank(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        avg_hip = (angles["left_hip"] + angles["right_hip"]) / 2.0
        avg_knee = (angles["left_knee"] + angles["right_knee"]) / 2.0
        aligned = avg_hip >= 158.0 and avg_knee >= 155.0
        depth_pct = int(max(0, min(100, round((avg_hip - 120.0) / (180.0 - 120.0) * 100.0))))
        feedback: List[dict] = []

        if aligned:
            self.state = "BOTTOM"  # Holding active plank
            if self.max_angle_in_rep <= 0.0:
                self.max_angle_in_rep = now
            elif now - self.max_angle_in_rep >= 5.0:
                self.rep_count += 1
                self.correct_reps += 1
                self.max_angle_in_rep = now
                self.rep_completed_until = now + 1.5
            feedback.append({"type": "good", "color": "green", "text": "Hold steady — great plank alignment!"})
        else:
            self.state = "STANDING"
            self.max_angle_in_rep = 0.0
            if avg_hip < 158.0:
                self._record_issue("Keep hips aligned.")
                feedback.append({"type": "error", "color": "red", "text": "Keep your back & hips straight."})
            else:
                feedback.append({"type": "warn", "color": "orange", "text": "Straighten legs to lock into plank."})

        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "5s Plank interval completed!"})
        return feedback, depth_pct

    def _step_deadlift(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        avg_hip = (angles["left_hip"] + angles["right_hip"]) / 2.0
        torso_lean = angles["torso_inclination"]
        depth_pct = int(max(0, min(100, round((170.0 - avg_hip) / (170.0 - 95.0) * 100.0))))
        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if avg_hip < 148.0:
                self.state = "DESCENDING"
                self.reached_bottom = False
                self.min_angle_in_rep = avg_hip
                self.rep_had_issue = False
        elif self.state == "DESCENDING":
            self.min_angle_in_rep = min(self.min_angle_in_rep, avg_hip)
            if avg_hip <= 105.0:
                self.state = "BOTTOM"
                self.reached_bottom = True
            elif avg_hip >= 160.0:
                self.state = "STANDING"
                if self.min_angle_in_rep < 138.0:
                    self.incomplete_warning_until = now + 2.0
                    self._record_issue("Hinge deeper at hips.")
        elif self.state == "BOTTOM":
            if avg_hip > 118.0:
                self.state = "ASCENDING"
        elif self.state == "ASCENDING":
            if avg_hip >= 160.0 and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.rep_completed_until = now + 1.8
                if torso_lean > 55.0:
                    self.rep_had_issue = True
                    self._record_issue("Keep your back straight.")
                if self.rep_had_issue:
                    self.incorrect_reps += 1
                else:
                    self.correct_reps += 1
                self.reached_bottom = False

        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Hinge deeper at your hips."})
        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "Repetition completed."})
        elif not feedback:
            feedback.append({"type": "good", "color": "green", "text": "Keep spine neutral — hinge through hips."})
        return feedback, depth_pct

    def _step_jumping_jacks(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        sh_ang = angles["shoulder_angle"]
        depth_pct = int(max(0, min(100, round((sh_ang - 25.0) / (145.0 - 25.0) * 100.0))))
        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if sh_ang > 65.0:
                self.state = "ASCENDING"
                self.reached_bottom = False
                self.max_angle_in_rep = sh_ang
        elif self.state == "ASCENDING":
            self.max_angle_in_rep = max(self.max_angle_in_rep, sh_ang)
            if sh_ang >= 130.0:
                self.state = "BOTTOM"
                self.reached_bottom = True
            elif sh_ang <= 45.0:
                self.state = "STANDING"
                if self.max_angle_in_rep > 80.0:
                    self.incomplete_warning_until = now + 1.5
                    self._record_issue("Raise arms fully overhead.")
        elif self.state == "BOTTOM":
            if sh_ang < 115.0:
                self.state = "DESCENDING"
        elif self.state == "DESCENDING":
            if sh_ang <= 45.0 and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.correct_reps += 1
                self.rep_completed_until = now + 1.2
                self.reached_bottom = False

        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Raise arms all the way overhead."})
        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "Repetition completed."})
        elif not feedback:
            feedback.append({"type": "good", "color": "green", "text": "Great rhythm — keep jumping!"})
        return feedback, depth_pct

    def _step_crunches(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        avg_hip = (angles["left_hip"] + angles["right_hip"]) / 2.0
        depth_pct = int(max(0, min(100, round((145.0 - avg_hip) / (145.0 - 80.0) * 100.0))))
        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if avg_hip < 125.0:
                self.state = "DESCENDING"
                self.reached_bottom = False
                self.min_angle_in_rep = avg_hip
        elif self.state == "DESCENDING":
            self.min_angle_in_rep = min(self.min_angle_in_rep, avg_hip)
            if avg_hip <= 88.0:
                self.state = "BOTTOM"
                self.reached_bottom = True
            elif avg_hip >= 134.0:
                self.state = "STANDING"
                if self.min_angle_in_rep < 115.0:
                    self.incomplete_warning_until = now + 1.8
                    self._record_issue("Curl higher for full crunch.")
        elif self.state == "BOTTOM":
            if avg_hip > 100.0:
                self.state = "ASCENDING"
        elif self.state == "ASCENDING":
            if avg_hip >= 132.0 and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.correct_reps += 1
                self.rep_completed_until = now + 1.5
                self.reached_bottom = False

        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Curl ribs closer to knees."})
        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "Repetition completed."})
        elif not feedback:
            feedback.append({"type": "good", "color": "green", "text": "Core engaged — controlled crunch."})
        return feedback, depth_pct

    def _step_lateral_raises(self, angles: Dict[str, int], now: float) -> Tuple[List[dict], int]:
        sh_ang = angles["shoulder_angle"]
        torso_lean = angles["torso_inclination"]
        depth_pct = int(max(0, min(100, round((sh_ang - 20.0) / (90.0 - 20.0) * 100.0))))
        feedback: List[dict] = []

        if self.state == "COMPLETED REP":
            self.state = "STANDING"

        if self.state == "STANDING":
            if sh_ang > 45.0:
                self.state = "ASCENDING"
                self.reached_bottom = False
                self.max_angle_in_rep = sh_ang
                self.max_torso_lean_in_rep = torso_lean
                self.rep_had_issue = False
        elif self.state == "ASCENDING":
            self.max_angle_in_rep = max(self.max_angle_in_rep, sh_ang)
            self.max_torso_lean_in_rep = max(self.max_torso_lean_in_rep, torso_lean)
            if sh_ang >= 78.0:
                self.state = "BOTTOM"
                self.reached_bottom = True
            elif sh_ang <= 35.0:
                self.state = "STANDING"
                if self.max_angle_in_rep > 55.0:
                    self.incomplete_warning_until = now + 1.8
                    self._record_issue("Raise arms to shoulder height.")
        elif self.state == "BOTTOM":
            if sh_ang < 65.0:
                self.state = "DESCENDING"
        elif self.state == "DESCENDING":
            if sh_ang <= 35.0 and self.reached_bottom:
                self.state = "COMPLETED REP"
                self.rep_count += 1
                self.rep_completed_until = now + 1.5
                if self.max_torso_lean_in_rep > 20.0:
                    self.rep_had_issue = True
                    self._record_issue("Keep your back straight.")
                if self.rep_had_issue:
                    self.incorrect_reps += 1
                else:
                    self.correct_reps += 1
                self.reached_bottom = False

        if torso_lean > 20.0:
            feedback.append({"type": "error", "color": "red", "text": "Keep your back straight — avoid swinging."})
        if now < self.incomplete_warning_until:
            feedback.append({"type": "error", "color": "red", "text": "Raise arms up to shoulder level."})
        if now < self.rep_completed_until:
            feedback.insert(0, {"type": "good", "color": "green", "text": "Repetition completed."})
        elif not feedback:
            feedback.append({"type": "good", "color": "green", "text": "Smooth lateral raise control."})
        return feedback, depth_pct

    def get_summary(self) -> dict:
        duration_sec = max(1, int(round(time.time() - self.started_at)))
        avg_fps = round(sum(self.fps_history) / len(self.fps_history), 1) if self.fps_history else 0.0
        avg_vis = round(sum(self.visibility_history) / len(self.visibility_history), 1) if self.visibility_history else 0.0
        return {
            "exercise": self.exercise,
            "exercise_label": SUPPORTED_EXERCISES.get(self.exercise, "SQUAT"),
            "total_reps": self.rep_count,
            "correct_reps": self.correct_reps,
            "incorrect_reps": self.incorrect_reps,
            "duration_sec": duration_sec,
            "avg_visibility": avg_vis,
            "avg_fps": avg_fps,
            "detected_issues": [
                {"issue": k, "count": v}
                for k, v in sorted(self.issue_counts.items(), key=lambda x: x[1], reverse=True)
            ],
        }


def analyze_bgr_frame(frame: "np.ndarray", tracker: ExerciseSessionTracker) -> dict:
    """Run MediaPipe Pose on a BGR OpenCV frame and update tracker state."""
    landmarker = get_landmarker()
    if landmarker is None:
        return {
            "detected": False,
            "engine": "opencv-only",
            "landmarks": [],
            "angles": {},
            "feedback": [{"type": "error", "color": "red", "text": "PoseLandmarker model file not found."}],
            "exercise": tracker.exercise,
            "exercise_label": SUPPORTED_EXERCISES.get(tracker.exercise, "SQUAT"),
            "fps": 0,
            "visibility_pct": 0,
            "rep_count": tracker.rep_count,
            "correct_reps": tracker.correct_reps,
            "incorrect_reps": tracker.incorrect_reps,
            "state": tracker.state,
            "status": "OFFLINE",
            "depth_pct": 0,
            "summary": tracker.get_summary(),
        }

    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
    result = landmarker.detect(mp_image)

    if not result.pose_landmarks:
        fps = tracker._update_fps()
        return {
            "detected": False,
            "engine": "opencv+mediapipe",
            "landmarks": [],
            "angles": {},
            "feedback": [{"type": "warn", "color": "orange", "text": "Low visibility: Step back / adjust camera."}],
            "exercise": tracker.exercise,
            "exercise_label": SUPPORTED_EXERCISES.get(tracker.exercise, "SQUAT"),
            "fps": fps,
            "visibility_pct": 0,
            "rep_count": tracker.rep_count,
            "correct_reps": tracker.correct_reps,
            "incorrect_reps": tracker.incorrect_reps,
            "state": tracker.state,
            "status": "NO POSE",
            "depth_pct": 0,
            "summary": tracker.get_summary(),
        }

    lm = result.pose_landmarks[0]
    points = [
        {
            "x": round(float(lm[idx].x), 4),
            "y": round(float(lm[idx].y), 4),
            "visibility": round(float(getattr(lm[idx], "visibility", 1.0) or 1.0), 3),
        }
        for idx in MP_KEY_INDICES
    ]

    vis_pct = compute_visibility_pct(lm, tracker.exercise)
    raw_angles = extract_joint_angles(lm)
    state_payload = tracker.process_angles(raw_angles, vis_pct)

    return {
        "detected": True,
        "engine": "opencv+mediapipe",
        "landmarks": points,
        **state_payload,
    }


def analyze_image_bytes(img_bytes: bytes, tracker: ExerciseSessionTracker) -> dict:
    """Decode JPEG bytes, run MediaPipe Pose, and update tracker state."""
    if not CV2_AVAILABLE:
        return {
            "detected": False,
            "engine": "unavailable",
            "landmarks": [],
            "angles": {},
            "feedback": [{"type": "error", "color": "red", "text": "OpenCV is not installed on the server."}],
            "exercise": tracker.exercise,
            "exercise_label": SUPPORTED_EXERCISES.get(tracker.exercise, "SQUAT"),
            "fps": 0,
            "visibility_pct": 0,
            "rep_count": tracker.rep_count,
            "correct_reps": tracker.correct_reps,
            "incorrect_reps": tracker.incorrect_reps,
            "state": tracker.state,
            "status": "ERROR",
            "depth_pct": 0,
            "summary": tracker.get_summary(),
        }

    arr = np.frombuffer(img_bytes, dtype=np.uint8)
    frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
    if frame is None:
        return {
            "detected": False,
            "engine": "opencv-only",
            "landmarks": [],
            "angles": {},
            "feedback": [{"type": "warn", "color": "orange", "text": "Could not decode camera frame."}],
            "exercise": tracker.exercise,
            "exercise_label": SUPPORTED_EXERCISES.get(tracker.exercise, "SQUAT"),
            "fps": 0,
            "visibility_pct": 0,
            "rep_count": tracker.rep_count,
            "correct_reps": tracker.correct_reps,
            "incorrect_reps": tracker.incorrect_reps,
            "state": tracker.state,
            "status": "NO FRAME",
            "depth_pct": 0,
            "summary": tracker.get_summary(),
        }

    return analyze_bgr_frame(frame, tracker)
