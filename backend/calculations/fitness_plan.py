from datetime import date
from typing import Any


WORKOUT_TEMPLATES = {
    # ------------------------------------------------------------------------
    # BEGINNER TEMPLATES (3-4 training days, 3-4 rest/recovery days)
    # ------------------------------------------------------------------------
    "beginner": {
        "fat_loss": [
            {
                "day": "Monday",
                "focus": "Full Body Circuit & Strength",
                "is_rest": False,
                "exercises": [
                    {"name": "Bodyweight Squats", "sets": 3, "reps": "12-15", "notes": "Hips back and down, keep chest lifted.", "target_muscle": "Quadriceps & Glutes"},
                    {"name": "Incline Push-ups", "sets": 3, "reps": "8-10", "notes": "Hands elevated on sturdy bench or chair.", "target_muscle": "Chest & Triceps"},
                    {"name": "Glute Bridges", "sets": 3, "reps": "15", "notes": "Squeeze glutes at peak for 1 second.", "target_muscle": "Glutes & Hamstrings"},
                    {"name": "Plank Hold", "sets": 3, "reps": "30 sec", "notes": "Maintain rigid line from head to heels.", "target_muscle": "Core & Abs"},
                ],
                "reason": "Compound full-body movements maximize caloric burn and elevate metabolic rate."
            },
            {
                "day": "Tuesday",
                "focus": "Brisk Walking & Active Recovery",
                "is_rest": True,
                "exercises": [],
                "reason": "Light movement promotes muscular circulation and aids active tissue recovery."
            },
            {
                "day": "Wednesday",
                "focus": "Lower Body & Aerobic Capacity",
                "is_rest": False,
                "exercises": [
                    {"name": "Reverse Lunges", "sets": 3, "reps": "10 / leg", "notes": "Step back softly, 90-degree bend in knees.", "target_muscle": "Quadriceps & Core"},
                    {"name": "Pike Push-ups", "sets": 3, "reps": "8-10", "notes": "Hips elevated, controlled descent.", "target_muscle": "Shoulders & Triceps"},
                    {"name": "Jumping Jacks / Step Jacks", "sets": 3, "reps": "45 sec", "notes": "Light on balls of feet, steady rhythm.", "target_muscle": "Cardiovascular"},
                    {"name": "Bird Dogs", "sets": 3, "reps": "10 / side", "notes": "Extend opposite arm and leg smoothly.", "target_muscle": "Lower Back & Core"},
                ],
                "reason": "Increases heart rate and recruits large lower-body muscle groups for fat oxidation."
            },
            {
                "day": "Thursday",
                "focus": "Rest & Mobility Day",
                "is_rest": True,
                "exercises": [],
                "reason": "Essential rest period preventing central nervous system fatigue and injury."
            },
            {
                "day": "Friday",
                "focus": "Upper Body & Core Conditioning",
                "is_rest": False,
                "exercises": [
                    {"name": "Knee Push-ups / Standard Push-ups", "sets": 3, "reps": "8-12", "notes": "Elbows tucked at 45 degrees, full depth.", "target_muscle": "Chest, Shoulders & Triceps"},
                    {"name": "Doorframe Bodyweight Rows", "sets": 3, "reps": "12", "notes": "Pull chest toward doorframe, squeeze shoulder blades.", "target_muscle": "Upper Back & Biceps"},
                    {"name": "Bodyweight Squat Pulses", "sets": 3, "reps": "15", "notes": "Pulse at bottom half of squat for muscular endurance.", "target_muscle": "Quadriceps"},
                    {"name": "Deadbugs", "sets": 3, "reps": "12 / side", "notes": "Lower back pressed flat against the floor.", "target_muscle": "Deep Core"},
                ],
                "reason": "Builds muscular tone and posture while sustaining calorie expenditure."
            },
            {
                "day": "Saturday",
                "focus": "Outdoor Recreation & Low-Impact Cardio",
                "is_rest": True,
                "exercises": [],
                "reason": "Relaxed outdoor activity (cycling, walking, light sports) for mental wellness."
            },
            {
                "day": "Sunday",
                "focus": "Full Rest & Recovery",
                "is_rest": True,
                "exercises": [],
                "reason": "Full rest ensures complete muscle fiber recovery for the coming week."
            },
        ],
        "muscle_gain": [
            {
                "day": "Monday",
                "focus": "Full Body Hypertrophy A",
                "is_rest": False,
                "exercises": [
                    {"name": "Tempo Bodyweight Squats", "sets": 4, "reps": "10-12", "notes": "3 seconds descent, 1 second pause at bottom.", "target_muscle": "Quadriceps & Glutes"},
                    {"name": "Standard Push-ups", "sets": 4, "reps": "8-12", "notes": "Chest to floor, lockout at top.", "target_muscle": "Chest & Triceps"},
                    {"name": "Doorframe Rows", "sets": 3, "reps": "12", "notes": "Pull with back muscles, slow negative.", "target_muscle": "Upper Back"},
                    {"name": "Hollow Body Hold", "sets": 3, "reps": "25 sec", "notes": "Engage abs, lower back glued to floor.", "target_muscle": "Core"},
                ],
                "reason": "Progressive mechanical tension to stimulate lean muscle hypertrophy."
            },
            {
                "day": "Tuesday",
                "focus": "Rest & Nutrient Replenishment",
                "is_rest": True,
                "exercises": [],
                "reason": "Muscle protein synthesis occurs primarily during rest and recovery periods."
            },
            {
                "day": "Wednesday",
                "focus": "Full Body Hypertrophy B",
                "is_rest": False,
                "exercises": [
                    {"name": "Bulgarian Split Squats (or Lunges)", "sets": 3, "reps": "8-10 / leg", "notes": "Rear foot on low bench, control downward movement.", "target_muscle": "Quads & Glutes"},
                    {"name": "Diamond / Close-grip Push-ups", "sets": 3, "reps": "8-10", "notes": "Hands close under chest to target triceps.", "target_muscle": "Triceps & Inner Chest"},
                    {"name": "Prone Cobra / Superman", "sets": 3, "reps": "12", "notes": "Lift chest and legs, hold for 2 seconds.", "target_muscle": "Posterior Chain & Erector Spinae"},
                    {"name": "Side Planks", "sets": 3, "reps": "20 sec / side", "notes": "Keep hips elevated and body straight.", "target_muscle": "Obliques"},
                ],
                "reason": "Unilateral and accessory exercises to balance muscle symmetry and size."
            },
            {
                "day": "Thursday",
                "focus": "Rest Day",
                "is_rest": True,
                "exercises": [],
                "reason": "Allows tissue remodeling and prevents cumulative fatigue."
            },
            {
                "day": "Friday",
                "focus": "Full Body Hypertrophy C",
                "is_rest": False,
                "exercises": [
                    {"name": "Chair Dips", "sets": 3, "reps": "10-12", "notes": "Elbows bend to 90 degrees, keep back near chair.", "target_muscle": "Triceps & Anterior Deltoid"},
                    {"name": "Jump Squats / Explosive Squats", "sets": 3, "reps": "10", "notes": "Land softly with knees slightly bent.", "target_muscle": "Type-II Muscle Fibers"},
                    {"name": "Decline Push-ups", "sets": 3, "reps": "8-10", "notes": "Feet on chair or step to overload upper chest.", "target_muscle": "Upper Chest & Shoulders"},
                    {"name": "Bicycle Crunches", "sets": 3, "reps": "15 / side", "notes": "Controlled twisting motion without pulling neck.", "target_muscle": "Abdominals"},
                ],
                "reason": "High-effort compound training finishing the weekly volume target."
            },
            {
                "day": "Saturday",
                "focus": "Mobility & Joint Stretching",
                "is_rest": True,
                "exercises": [],
                "reason": "Maintains flexibility and prevents joint stiffness."
            },
            {
                "day": "Sunday",
                "focus": "Complete Rest",
                "is_rest": True,
                "exercises": [],
                "reason": "Prepares the body for optimal strength output on Monday."
            },
        ],
    },

    # ------------------------------------------------------------------------
    # INTERMEDIATE TEMPLATES (4-5 training days)
    # ------------------------------------------------------------------------
    "intermediate": {
        "fat_loss": [
            {
                "day": "Monday",
                "focus": "Upper Body Power & Density",
                "is_rest": False,
                "exercises": [
                    {"name": "Decline Push-ups", "sets": 4, "reps": "12-15", "notes": "Feet elevated, explosive push.", "target_muscle": "Upper Chest & Shoulders"},
                    {"name": "Wide Push-ups", "sets": 3, "reps": "12-15", "notes": "Hands 1.5x shoulder width.", "target_muscle": "Chest"},
                    {"name": "Bodyweight Doorframe Rows", "sets": 4, "reps": "15", "notes": "Lean back further for higher resistance.", "target_muscle": "Lats & Rhomboids"},
                    {"name": "Mountain Climbers", "sets": 3, "reps": "45 sec", "notes": "Fast knee drive with flat back.", "target_muscle": "Core & Cardio"},
                ],
                "reason": "Upper body resistance training preserves muscle while in a calorie deficit."
            },
            {
                "day": "Tuesday",
                "focus": "Lower Body & HIIT Conditioning",
                "is_rest": False,
                "exercises": [
                    {"name": "Bulgarian Split Squats", "sets": 4, "reps": "12 / leg", "notes": "Full depth, drive through front heel.", "target_muscle": "Quadriceps & Glutes"},
                    {"name": "Jump Squats", "sets": 3, "reps": "15", "notes": "Explosive upward drive, soft landing.", "target_muscle": "Power & Glutes"},
                    {"name": "Single-leg Glute Bridges", "sets": 3, "reps": "12 / leg", "notes": "Hips level throughout the movement.", "target_muscle": "Hamstrings"},
                    {"name": "Burpees", "sets": 3, "reps": "10-12", "notes": "Smooth transition from plank to jump.", "target_muscle": "Full Body Conditioning"},
                ],
                "reason": "High-intensity interval lower-body routine to accelerate post-exercise oxygen consumption (EPOC)."
            },
            {
                "day": "Wednesday",
                "focus": "Active Recovery & Core Stability",
                "is_rest": True,
                "exercises": [],
                "reason": "Light walking and core stabilization allows high weekly performance."
            },
            {
                "day": "Thursday",
                "focus": "Push & Core Hypertrophy",
                "is_rest": False,
                "exercises": [
                    {"name": "Standard Push-ups", "sets": 4, "reps": "15-20", "notes": "High reps with clean form.", "target_muscle": "Chest & Triceps"},
                    {"name": "Pike Push-ups", "sets": 3, "reps": "12", "notes": "Target vertical pressing strength.", "target_muscle": "Deltoids"},
                    {"name": "Bench / Chair Dips", "sets": 4, "reps": "15", "notes": "Slow 2-second negative phase.", "target_muscle": "Triceps"},
                    {"name": "Plank Shoulder Taps", "sets": 3, "reps": "20 taps", "notes": "Resist hip rotation.", "target_muscle": "Core Anti-Rotation"},
                ],
                "reason": "Targeted pushing volume to develop definition and endurance."
            },
            {
                "day": "Friday",
                "focus": "Pull & Leg Metcon",
                "is_rest": False,
                "exercises": [
                    {"name": "Bodyweight Squat to Lunge Combo", "sets": 3, "reps": "10 combos", "notes": "Squat -> lunge left -> lunge right = 1 rep.", "target_muscle": "Legs"},
                    {"name": "Towel Rows (under table / door)", "sets": 4, "reps": "12", "notes": "Squeeze lats at apex.", "target_muscle": "Lats & Biceps"},
                    {"name": "Calf Raises (Single-leg)", "sets": 3, "reps": "20 / leg", "notes": "Full stretch at bottom, hold at top.", "target_muscle": "Calves"},
                    {"name": "Hanging Knee Raises / Reverse Crunches", "sets": 3, "reps": "15", "notes": "Curl pelvis toward ribs.", "target_muscle": "Lower Abs"},
                ],
                "reason": "Combines pulling strength with high metabolic leg volume."
            },
            {
                "day": "Saturday",
                "focus": "Rest & Mobility",
                "is_rest": True,
                "exercises": [],
                "reason": "Restorative recovery."
            },
            {
                "day": "Sunday",
                "focus": "Complete Rest",
                "is_rest": True,
                "exercises": [],
                "reason": "Full systemic recovery."
            },
        ],
        "muscle_gain": [
            {
                "day": "Monday",
                "focus": "Upper Body Hypertrophy (Push Focus)",
                "is_rest": False,
                "exercises": [
                    {"name": "Standard Push-ups", "sets": 4, "reps": "15-18", "notes": "Strict 2-second eccentric phase.", "target_muscle": "Chest & Triceps"},
                    {"name": "Decline Push-ups", "sets": 3, "reps": "12", "notes": "Feet elevated 30-40 cm.", "target_muscle": "Upper Pectorals"},
                    {"name": "Pike Push-ups", "sets": 3, "reps": "10", "notes": "Controlled vertical pressing.", "target_muscle": "Shoulders"},
                    {"name": "Dips (Chair / Parallel bars)", "sets": 3, "reps": "12", "notes": "Keep shoulders packed down.", "target_muscle": "Triceps"},
                ],
                "reason": "High mechanical volume targeting anterior pushing muscles."
            },
            {
                "day": "Tuesday",
                "focus": "Lower Body Quad & Calves Focus",
                "is_rest": False,
                "exercises": [
                    {"name": "Bulgarian Split Squats", "sets": 4, "reps": "10-12 / leg", "notes": "Deep stretch on rear leg.", "target_muscle": "Quadriceps & Glute Max"},
                    {"name": "Tempo Bodyweight Squats", "sets": 4, "reps": "15", "notes": "4 seconds down, explosive up.", "target_muscle": "Quads"},
                    {"name": "Walking Lunges", "sets": 3, "reps": "20 steps", "notes": "Keep torso upright.", "target_muscle": "Legs & Core"},
                    {"name": "Standing Calf Raises", "sets": 4, "reps": "25", "notes": "Pause 2 seconds at peak contraction.", "target_muscle": "Gastrocnemius"},
                ],
                "reason": "Intense lower body stimulus triggers growth hormone and leg mass."
            },
            {
                "day": "Wednesday",
                "focus": "Rest & Recovery",
                "is_rest": True,
                "exercises": [],
                "reason": "Mid-week rest facilitates muscular rebuilding and glycogen replenishment."
            },
            {
                "day": "Thursday",
                "focus": "Upper Body Hypertrophy (Pull & Arms)",
                "is_rest": False,
                "exercises": [
                    {"name": "Inverted Rows", "sets": 4, "reps": "12", "notes": "Chest to bar/table edge.", "target_muscle": "Rhomboids & Lats"},
                    {"name": "Diamond Push-ups", "sets": 3, "reps": "12", "notes": "Elbows close to ribs.", "target_muscle": "Triceps"},
                    {"name": "Doorframe Bicep Pulls", "sets": 3, "reps": "12 / arm", "notes": "Isolate bicep flex.", "target_muscle": "Biceps"},
                    {"name": "Plank to Push-up Transitions", "sets": 3, "reps": "10", "notes": "Alternate leading arm.", "target_muscle": "Shoulders & Core"},
                ],
                "reason": "Balances anterior pushing volume with posterior pulling development."
            },
            {
                "day": "Friday",
                "focus": "Posterior Chain & Core Strength",
                "is_rest": False,
                "exercises": [
                    {"name": "Nordic Curl Negatives / Romanian Glute Hinge", "sets": 3, "reps": "8-10", "notes": "Slow controlled hinge at hips.", "target_muscle": "Hamstrings"},
                    {"name": "Single-leg Glute Bridges", "sets": 3, "reps": "15 / leg", "notes": "Squeeze hard at top.", "target_muscle": "Glutes"},
                    {"name": "Reverse Hyperextensions", "sets": 3, "reps": "15", "notes": "Lie face down, lift straight legs.", "target_muscle": "Lower Back & Glutes"},
                    {"name": "Hanging / Lying Leg Raises", "sets": 4, "reps": "12-15", "notes": "Controlled movement without swinging.", "target_muscle": "Abdominals"},
                ],
                "reason": "Strengthens posterior chain, improving posture and athletic hip drive."
            },
            {
                "day": "Saturday",
                "focus": "Rest & Light Mobility",
                "is_rest": True,
                "exercises": [],
                "reason": "Active recovery day."
            },
            {
                "day": "Sunday",
                "focus": "Complete Rest",
                "is_rest": True,
                "exercises": [],
                "reason": "Total rest before the next training cycle."
            },
        ],
    }
}


def build_fitness_plan(
    goal: str,
    experience: str | None,
    is_minor: bool,
    today_override: date | None = None,
) -> dict[str, Any]:
    """Generate weekly fitness plan tailored to user's goal, level, and age."""
    # Minors are automatically protected with beginner volume
    if is_minor:
        level = "beginner"
    else:
        level = (experience or "beginner").lower()
        if level not in WORKOUT_TEMPLATES:
            level = "beginner"

    goal_key = (goal or "general_fitness").lower()
    # Normalize goal to template keys
    template_goal = "muscle_gain" if goal_key == "muscle_gain" else "fat_loss"

    plan_week = WORKOUT_TEMPLATES[level].get(
        template_goal,
        WORKOUT_TEMPLATES["beginner"]["fat_loss"]
    )

    # Determine today's workout
    current_date = today_override or date.today()
    weekday_idx = current_date.weekday()  # 0 = Monday, ..., 6 = Sunday
    today_routine = plan_week[weekday_idx]

    return {
        "level": level,
        "goal": goal_key,
        "is_minor": is_minor,
        "week": plan_week,
        "today": today_routine,
    }
