export type AuthScreenId =
  | "splash"
  | "register"
  | "login"
  | "forgot-password"
  | "otp"
  | "person-registration";

export type MainTabId = "home" | "exercises" | "report" | "meals" | "cv_ai" | "shop" | "settings";

export type FitnessGoal =
  | "weight_loss"
  | "weight_gain"
  | "muscle_building"
  | "calisthenics"
  | "stay_fit";

export type GenderType = "male" | "female" | "other";

export interface PersonProfile {
  name: string;
  gender: GenderType;
  dateOfBirth: string;
  heightCm: number;
  weightKg: number;
  targetWeightKg: number;
  goal: FitnessGoal;
  workoutsPerMonth: number;
  workoutDurationMin: number;
}

export interface AuthScreenMeta {
  id: AuthScreenId;
  label: string;
  shortLabel: string;
}

export const AUTH_SCREENS: AuthScreenMeta[] = [
  { id: "splash", label: "1. Splash", shortLabel: "Splash" },
  { id: "register", label: "2. Register", shortLabel: "Register" },
  { id: "login", label: "3. Login", shortLabel: "Login" },
  { id: "forgot-password", label: "4. Forgot", shortLabel: "Forgot" },
  { id: "otp", label: "5. OTP", shortLabel: "OTP" },
  { id: "person-registration", label: "6. Setup Profile", shortLabel: "Setup" },
];

export interface Habit {
  id: string;
  name: string;
  icon: string;
  days: boolean[];
}

export interface DailyTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface MindsetCheckIn {
  energy: number;
  focus: number;
  motivation: number;
}

export type MuscleZone = "glutes" | "quads" | "chest" | "back" | "core" | "shoulders" | "arms";

export type DomainCategory = "Abs" | "Arm" | "Forearm" | "Chest" | "Leg" | "Calisthenics" | "Stretch";

export interface WorkoutProgram {
  id: string;
  title: string;
  domain: DomainCategory;
  level: "Beginner" | "Intermediate" | "Advanced";
  durationMin: number;
  exerciseCount: number;
  targetMuscle: string;
  muscleZone: MuscleZone;
  animationType: "squat" | "pushup" | "crunch" | "curl" | "pullup" | "stretch";
  videoUrl?: string;
  steps: string[];
  mistakes: string[];
}

export type DietCategory = "vegetarian" | "non_vegetarian" | "eggetarian" | "vegan";
export type BudgetTier = "budget" | "moderate" | "premium";

export interface MealTrackerConfig {
  mealsPerDay: number;
  diet: DietCategory;
  budget: BudgetTier;
  goal: "weight_loss" | "weight_gain" | "muscle_building" | "calisthenics";
}

export interface MealPlanSlot {
  id: string;
  slotName: string;
  time: string;
  dish: string;
  items: string;
  calories: number;
  proteinG: number;
  estimatedCostInr: number;
  logged: boolean;
}

export interface Product {
  id: string;
  name: string;
  category: "Supplements" | "Equipment" | "Apparel" | "Accessories";
  priceInr: number;
  originalPriceInr?: number;
  rating: number;
  badge?: string;
  description: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface ChatMessage {
  id: string;
  sender: "user" | "coach";
  text: string;
  steps?: string[];
  timestamp: string;
}
