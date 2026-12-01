import {
  DailyTask,
  Habit,
  MealPlanSlot,
  MealTrackerConfig,
  Product,
  WorkoutProgram,
} from "../types";

export const DEFAULT_HABITS: Habit[] = [
  {
    id: "workout",
    name: "Workout",
    icon: "🏋️",
    days: Array.from({ length: 28 }, (_, i) => i < 18 && i % 2 === 0),
  },
  {
    id: "water",
    name: "Water (3L)",
    icon: "💧",
    days: Array.from({ length: 28 }, (_, i) => i < 20 && i !== 5 && i !== 12),
  },
  {
    id: "sleep",
    name: "Sleep 7h+",
    icon: "😴",
    days: Array.from({ length: 28 }, (_, i) => i < 19 && i % 3 !== 0),
  },
  {
    id: "steps",
    name: "8k Steps",
    icon: "👟",
    days: Array.from({ length: 28 }, (_, i) => i < 17 && i % 4 !== 1),
  },
  {
    id: "meals",
    name: "Clean Meals",
    icon: "🥗",
    days: Array.from({ length: 28 }, (_, i) => i < 18 && i % 3 !== 2),
  },
  {
    id: "stretching",
    name: "Stretching",
    icon: "🧘",
    days: Array.from({ length: 28 }, (_, i) => i < 16 && i % 2 === 1),
  },
];

export const DEFAULT_TASKS: DailyTask[] = [
  { id: "t1", title: "Complete today's domain workout", completed: true },
  { id: "t2", title: "Log all daily meals & protein", completed: true },
  { id: "t3", title: "Check posture with OpenCV Coach", completed: false },
  { id: "t4", title: "Drink 3L water & stretch 10 min", completed: false },
];

export const WORKOUT_PROGRAMS: WorkoutProgram[] = [
  {
    id: "abs-beg",
    title: "Abs Beginner",
    domain: "Abs",
    level: "Beginner",
    durationMin: 14,
    exerciseCount: 16,
    targetMuscle: "Upper & Lower Abdominals",
    muscleZone: "core",
    animationType: "crunch",
    steps: [
      "Lie flat on your back with knees bent and feet planted hip-width apart.",
      "Exhale as you curl your shoulders off the floor, engaging your upper abs.",
      "Pause 1 second at the top without pulling your neck forward.",
      "Lower slowly with control while keeping core tension.",
    ],
    mistakes: [
      "Pulling on the back of the neck with your hands.",
      "Using hip momentum to swing upward.",
    ],
  },
  {
    id: "abs-int",
    title: "Abs Intermediate",
    domain: "Abs",
    level: "Intermediate",
    durationMin: 22,
    exerciseCount: 21,
    targetMuscle: "Obliques & Transverse Core",
    muscleZone: "core",
    animationType: "crunch",
    steps: [
      "Start in a controlled hollow hold with lower back pressed to the mat.",
      "Alternate bringing opposite elbow toward opposite knee in a smooth bicycle motion.",
      "Keep legs extended at 45° for deep core activation.",
    ],
    mistakes: [
      "Rushing reps too fast without full torso rotation.",
      "Letting lower back arch off the mat.",
    ],
  },
  {
    id: "abs-adv",
    title: "Abs Advanced",
    domain: "Abs",
    level: "Advanced",
    durationMin: 26,
    exerciseCount: 21,
    targetMuscle: "Six-Pack & Deep Core",
    muscleZone: "core",
    animationType: "crunch",
    steps: [
      "Brace your entire midline and lift straight legs smoothly to 90°.",
      "Lower legs slowly toward the floor without touching.",
      "Maintain steady breathing throughout every rep.",
    ],
    mistakes: [
      "Holding breath during high-tension holds.",
      "Allowing hips to rock side to side.",
    ],
  },
  {
    id: "arm-beg",
    title: "Arm & Bicep Sculpt",
    domain: "Arm",
    level: "Beginner",
    durationMin: 15,
    exerciseCount: 12,
    targetMuscle: "Biceps & Triceps",
    muscleZone: "arms",
    animationType: "curl",
    steps: [
      "Stand tall with elbows pinned firmly at your sides.",
      "Curl upward smoothly squeezing the biceps at the top.",
      "Lower for 2 full seconds resisting gravity.",
    ],
    mistakes: [
      "Swinging shoulders or lower back to lift the weight.",
      "Dropping the arms too quickly on the way down.",
    ],
  },
  {
    id: "forearm-power",
    title: "Forearm & Grip Strength",
    domain: "Forearm",
    level: "Beginner",
    durationMin: 12,
    exerciseCount: 10,
    targetMuscle: "Forearm Flexors & Grip",
    muscleZone: "arms",
    animationType: "curl",
    steps: [
      "Keep wrists neutral and forearms supported.",
      "Curl wrists upward slowly, pause, and extend fully.",
    ],
    mistakes: ["Moving the upper arm instead of isolating the wrist."],
  },
  {
    id: "chest-blast",
    title: "Killer Chest Workout",
    domain: "Chest",
    level: "Intermediate",
    durationMin: 20,
    exerciseCount: 14,
    targetMuscle: "Pectorals & Anterior Deltoids",
    muscleZone: "chest",
    animationType: "pushup",
    steps: [
      "Set hands slightly wider than shoulder width in a tight plank.",
      "Tuck elbows at a 45° angle as you lower your chest near the floor.",
      "Drive strongly through your palms back to full lockout.",
    ],
    mistakes: [
      "Flaring elbows straight out to 90°.",
      "Letting hips sag below plank alignment.",
    ],
  },
  {
    id: "leg-transform",
    title: "Intense Leg & Glute Shaping",
    domain: "Leg",
    level: "Intermediate",
    durationMin: 24,
    exerciseCount: 16,
    targetMuscle: "Quadriceps, Hamstrings & Glutes",
    muscleZone: "quads",
    animationType: "squat",
    steps: [
      "Stand with feet shoulder-width apart and toes slightly angled out.",
      "Push hips back and bend knees until thighs are parallel to the floor.",
      "Keep chest proud and drive through heels to stand tall.",
    ],
    mistakes: [
      "Knees caving inward during ascent.",
      "Heels lifting off the ground.",
    ],
  },
  {
    id: "calisthenics-flow",
    title: "Calisthenics Mastery",
    domain: "Calisthenics",
    level: "Intermediate",
    durationMin: 28,
    exerciseCount: 12,
    targetMuscle: "Full Body & Lats",
    muscleZone: "back",
    animationType: "pullup",
    steps: [
      "Engage scapulae (pull shoulder blades down and back) before pulling.",
      "Drive elbows down toward your hips until chin clears the bar.",
      "Lower all the way down with complete control.",
    ],
    mistakes: [
      "Half-reps without full extension at the bottom.",
      "Kicking legs for momentum.",
    ],
  },
  {
    id: "stretch-recovery",
    title: "Full Body Stretching",
    domain: "Stretch",
    level: "Beginner",
    durationMin: 10,
    exerciseCount: 8,
    targetMuscle: "Spine, Hips & Hamstrings",
    muscleZone: "core",
    animationType: "stretch",
    steps: [
      "Inhale deeply to lengthen the spine before folding into each stretch.",
      "Hold every position for 20–30 seconds without bouncing.",
    ],
    mistakes: ["Forcing range of motion into sharp pain."],
  },
];

export function generateCategorizedMeals(config: MealTrackerConfig): MealPlanSlot[] {
  const isVeg = config.diet === "vegetarian" || config.diet === "vegan";
  const isVegan = config.diet === "vegan";
  const costFactor = config.budget === "budget" ? 0.7 : config.budget === "premium" ? 1.5 : 1.0;
  const calFactor =
    config.goal === "weight_loss"
      ? 0.8
      : config.goal === "weight_gain" || config.goal === "muscle_building"
      ? 1.25
      : 1.0;

  const baseMeals: MealPlanSlot[] = [
    {
      id: "m1",
      slotName: "Breakfast",
      time: "08:00 AM",
      dish: isVegan
        ? "Oats Chia Bowl + Soy Milk"
        : isVeg
        ? "Masala Oats + Paneer Bhurji"
        : "4 Boiled Eggs + Oats Toast",
      items: isVegan
        ? "60g rolled oats, 250ml soy milk, banana, flaxseeds"
        : isVeg
        ? "60g oats, 80g low-fat paneer, veggies"
        : "2 whole eggs + 2 egg whites, 2 whole-wheat toast",
      calories: Math.round(420 * calFactor),
      proteinG: Math.round(24 * calFactor),
      estimatedCostInr: Math.round(65 * costFactor),
      logged: true,
    },
    {
      id: "m2",
      slotName: "Lunch",
      time: "01:30 PM",
      dish: isVegan
        ? "Rajma Chawal + Tofu Salad"
        : isVeg
        ? "2 Roti + Dal Tadka + Curd + Paneer"
        : "Grilled Chicken Breast + Brown Rice + Dal",
      items: isVegan
        ? "150g cooked rajma, 120g rice, 100g grilled tofu"
        : isVeg
        ? "2 whole-wheat roti, 1 bowl dal, 100g curd, salad"
        : "150g chicken breast, 150g rice, green veggies",
      calories: Math.round(640 * calFactor),
      proteinG: Math.round(36 * calFactor),
      estimatedCostInr: Math.round(110 * costFactor),
      logged: true,
    },
    {
      id: "m3",
      slotName: "Pre-Workout Snack",
      time: "05:00 PM",
      dish: config.budget === "budget" ? "Roasted Chana + Banana" : "Peanut Butter Banana + Whey/Soy Shake",
      items:
        config.budget === "budget"
          ? "50g roasted black chana, 1 ripe banana"
          : "1 scoop protein, 1 banana, 15g almonds",
      calories: Math.round(260 * calFactor),
      proteinG: Math.round(18 * calFactor),
      estimatedCostInr: Math.round(45 * costFactor),
      logged: false,
    },
    {
      id: "m4",
      slotName: "Dinner",
      time: "08:30 PM",
      dish: isVegan
        ? "Soya Chunks Stir-Fry + 2 Roti"
        : isVeg
        ? "Soya & Paneer Sabzi + 2 Roti"
        : "Grilled Fish / Egg Curry + 2 Roti",
      items: isVegan
        ? "50g boiled soya chunks, mixed veggies, 2 roti"
        : isVeg
        ? "40g soya chunks, 60g paneer, 2 roti, cucumber"
        : "150g Rohu fish / 3 egg whites, 2 roti, salad",
      calories: Math.round(520 * calFactor),
      proteinG: Math.round(32 * calFactor),
      estimatedCostInr: Math.round(95 * costFactor),
      logged: false,
    },
    {
      id: "m5",
      slotName: "Mid-Morning Fuel",
      time: "11:00 AM",
      dish: "Sprouts Chaat & Nimbu Pani",
      items: "80g moong sprouts, onion, tomato, lemon",
      calories: Math.round(180 * calFactor),
      proteinG: Math.round(11 * calFactor),
      estimatedCostInr: Math.round(30 * costFactor),
      logged: false,
    },
    {
      id: "m6",
      slotName: "Bedtime Recovery",
      time: "10:15 PM",
      dish: isVegan ? "Almond Milk + Pumpkin Seeds" : "Warm Haldi Milk + 5 Soaked Almonds",
      items: "200ml warm milk, 10g seeds/almonds",
      calories: Math.round(150 * calFactor),
      proteinG: Math.round(8 * calFactor),
      estimatedCostInr: Math.round(35 * costFactor),
      logged: false,
    },
  ];

  return baseMeals.slice(0, Math.max(2, Math.min(6, config.mealsPerDay)));
}

export const STORE_PRODUCTS: Product[] = [
  {
    id: "p1",
    name: "DOJO Isolate Whey Protein (1kg)",
    category: "Supplements",
    priceInr: 2299,
    originalPriceInr: 2799,
    rating: 4.8,
    badge: "Bestseller",
    description: "27g pure protein per scoop, zero added sugar, lab-tested.",
  },
  {
    id: "p2",
    name: "Calisthenics Wooden Parallettes",
    category: "Equipment",
    priceInr: 1499,
    originalPriceInr: 1999,
    rating: 4.9,
    badge: "Calisthenics",
    description: "Anti-slip solid beechwood bars for L-sits, planche & push-ups.",
  },
  {
    id: "p3",
    name: "Heavy-Duty Resistance Bands (Set of 5)",
    category: "Equipment",
    priceInr: 799,
    originalPriceInr: 1199,
    rating: 4.7,
    description: "Progressive resistance 5kg to 45kg for home strength training.",
  },
  {
    id: "p4",
    name: "Creatine Monohydrate Micronized (250g)",
    category: "Supplements",
    priceInr: 899,
    rating: 4.8,
    badge: "Pure 3g/scoop",
    description: "Supports ATP power output, strength, and muscle recovery.",
  },
  {
    id: "p5",
    name: "DOJO Dry-Fit Compression Tee",
    category: "Apparel",
    priceInr: 699,
    originalPriceInr: 999,
    rating: 4.6,
    description: "Breathable 4-way stretch fabric built for intense sweat sessions.",
  },
  {
    id: "p6",
    name: "Leak-Proof Stainless Shaker (700ml)",
    category: "Accessories",
    priceInr: 549,
    rating: 4.7,
    description: "BPA-free steel shaker with silent mixing ball.",
  },
];

export const AI_ASSISTANT_PROMPTS = [
  "How does OpenCV posture check work?",
  "Best meal plan for my budget & goal?",
  "How to start Calisthenics as a beginner?",
  "How do I do Cable Kickbacks properly?",
];

export function getPersonalAiReply(query: string): { text: string; steps?: string[] } {
  const q = query.toLowerCase();
  if (q.includes("opencv") || q.includes("posture") || q.includes("camera") || q.includes("video")) {
    return {
      text: "OpenCV / Live AI Posture Tracker detects 17 key body joints on your camera or uploaded workout video and checks angles in real time:",
      steps: [
        "Go to the 'AI & CV' tab and choose Live Camera or Upload Video.",
        "Place your phone 5–6 feet away so your full body is visible.",
        "Green skeleton = Good form; Amber/Red alert tells you instantly if your knees cave or your back arches.",
      ],
    };
  }
  if (q.includes("meal") || q.includes("budget") || q.includes("diet") || q.includes("food")) {
    return {
      text: "Open the 'Meals' tab to set your exact meals/day (2–6), Veg/Non-Veg preference, daily budget (Budget/Moderate/Premium), and goal (Weight Loss, Gain, Muscle, or Calisthenics) — your meal chart adjusts automatically!",
    };
  }
  if (q.includes("calisthenics") || q.includes("beginner")) {
    return {
      text: "Calisthenics builds crazy relative strength using just your bodyweight! Start with these 3 fundamentals:",
      steps: [
        "Incline or Standard Push-ups: 3 sets × 8–12 reps",
        "Australian / Bodyweight Rows: 3 sets × 10 reps",
        "Hollow Body Hold & Squats: 3 sets × 30 sec / 15 reps",
      ],
    };
  }
  if (q.includes("kickback")) {
    return {
      text: "For clean Cable Kickbacks without straining your lower back:",
      steps: [
        "Hinge forward ~15° holding the frame and brace your abs tight.",
        "Kick straight back smoothly and squeeze your glute for 1 second.",
        "Avoid swinging your torso or arching your spine.",
      ],
    };
  }
  return {
    text: "I'm your personal DOJO AI Assistant! You can ask me anything about your workout splits, animated form guides, meal budget planning, OpenCV posture tracking, or supplements in our Store.",
  };
}
