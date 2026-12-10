import { DietCategory, FitnessGoal, PersonProfile } from "../types";

export interface BackendUser {
  id: number;
  name: string;
  email: string;
}

export interface BackendAnalysis {
  age: number;
  bmi: number;
  bmi_category: string | null;
  bmi_note: string;
  bmr_kcal: number;
  maintenance_kcal: number;
  target_kcal: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  fiber_g: number;
  water_l: number;
  is_minor: boolean;
}

export interface BackendDietPlan {
  targets?: { calories: number; protein_g: number };
  target_kcal?: number;
  target_protein_g?: number;
  meals?: Array<{
    meal_type?: string;
    name?: string;
    items?: Array<{ name: string; calories: number; protein_g: number; serving_desc?: string }>;
    total_calories?: number;
    total_protein_g?: number;
  }>;
  [key: string]: unknown;
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };

  if (["POST", "PUT", "PATCH", "DELETE"].includes(method)) {
    headers["X-Requested-With"] = "fitwise";
  }

  const res = await fetch(path, {
    ...options,
    method,
    headers,
    credentials: "include",
  });

  const text = await res.text();
  let data: any = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = null;
  }

  if (!res.ok) {
    const fieldMsg =
      Array.isArray(data?.error?.fields) && data.error.fields.length > 0
        ? `${data.error.fields[0].field}: ${data.error.fields[0].message}`
        : null;
    const detail =
      fieldMsg ||
      (typeof data?.error?.message === "string" ? data.error.message : null) ||
      (typeof data?.detail === "string"
        ? data.detail
        : Array.isArray(data?.detail)
          ? data.detail[0]?.msg || "Validation failed"
          : data?.message || `Request failed (${res.status})`);
    throw new Error(detail);
  }

  return data as T;
}

function mapGoalToBackend(
  goal: FitnessGoal
): "fat_loss" | "muscle_gain" | "maintenance" | "general_fitness" {
  switch (goal) {
    case "weight_loss":
      return "fat_loss";
    case "muscle_building":
    case "weight_gain":
      return "muscle_gain";
    case "calisthenics":
    case "stay_fit":
    default:
      return "general_fitness";
  }
}

function mapWorkoutsToActivity(
  workoutsPerMonth: number
): "sedentary" | "light" | "moderate" | "very_active" {
  if (workoutsPerMonth <= 8) return "light";
  if (workoutsPerMonth <= 16) return "moderate";
  return "very_active";
}

export async function apiRegister(payload: {
  name: string;
  email: string;
  phone?: string;
  password: string;
}) {
  return request<{ message: string }>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiLogin(payload: { email: string; password: string }) {
  return request<{ user: BackendUser; has_profile: boolean }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiUpsertProfile(
  profile: PersonProfile,
  diet: DietCategory = "vegetarian"
) {
  return request("/api/profile", {
    method: "PUT",
    body: JSON.stringify({
      date_of_birth: profile.dateOfBirth,
      sex: profile.gender === "female" ? "female" : "male",
      height_cm: profile.heightCm,
      weight_kg: profile.weightKg,
      activity: mapWorkoutsToActivity(profile.workoutsPerMonth),
      goal: mapGoalToBackend(profile.goal),
      diet,
      restrictions: null,
      experience: "beginner",
    }),
  });
}

export async function apiGetProfile() {
  return request<{
    id: number;
    user_id: number;
    date_of_birth: string;
    sex: string | null;
    height_cm: number | null;
    weight_kg: number | null;
    activity: string | null;
    goal: string | null;
    diet: string | null;
  }>("/api/profile");
}

export async function apiGetAnalysis() {
  return request<BackendAnalysis>("/api/analysis");
}

export async function apiGetDietPlan() {
  return request<BackendDietPlan>("/api/diet-plan");
}

export async function apiGetFitnessPlan() {
  return request<Record<string, unknown>>("/api/fitness-plan");
}

export interface AiChatResponse {
  text: string;
  steps?: string[] | null;
  source: string;
  personalized: boolean;
}

export async function apiAiChat(payload: {
  message: string;
  history?: Array<{ sender: string; text: string }>;
  profile_hint?: { name: string; goal: string };
}) {
  return request<AiChatResponse>("/api/ai/chat", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface OtpSendResult {
  message: string;
  masked_phone?: string | null;
  masked_email?: string | null;
  sms_sent: boolean;
  email_sent: boolean;
  expires_in: number;
  cooldown_seconds: number;
  dev_otp?: string | null;
}

export interface OtpVerifyResult {
  verified: boolean;
  message: string;
  user?: BackendUser | null;
  has_profile?: boolean | null;
}

export async function apiSendOtp(
  mobileNumber: string,
  purpose: "login" | "register" | "reset"
) {
  return request<OtpSendResult>("/api/auth/otp/send", {
    method: "POST",
    body: JSON.stringify({ mobile_number: mobileNumber, purpose }),
  });
}

export async function apiVerifyOtp(
  mobileNumber: string,
  code: string,
  purpose: "login" | "register" | "reset" = "login"
) {
  return request<OtpVerifyResult>("/api/auth/otp/verify", {
    method: "POST",
    body: JSON.stringify({ mobile_number: mobileNumber, code, purpose }),
  });
}

export async function apiResetPassword(payload: {
  email: string;
  code: string;
  new_password: string;
}) {
  return request<{ message: string }>("/api/auth/reset-password", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export interface TrackerStateDto {
  habits?: any[] | null;
  tasks?: any[] | null;
  mindset?: { energy: number; focus: number; motivation: number } | null;
  weight_logs?: Array<{ day: string; kg: number }> | null;
  meal_logs?: { config: any; loggedIds: string[] } | null;
}

export async function apiGetTrackerState() {
  return request<TrackerStateDto>("/api/tracker/state");
}

export async function apiSaveTrackerState(payload: TrackerStateDto) {
  return request<{ message: string }>("/api/tracker/state", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export interface DatasetExercise {
  id: string;
  name: string;
  category?: string;
  mechanic?: string;
  pattern?: string;
  equipment: string[];
  muscles: { primary: string[]; secondary: string[] };
  regions?: string[];
  steps: string[];
  tips: string[];
  level?: string;
  lang_applied?: string;
  gif_url: string;
}

export interface ExercisesListResponse {
  total: number;
  count: number;
  results: DatasetExercise[];
  credit: string;
  repo_url: string;
  license_url: string;
}

export interface ExerciseFiltersResponse {
  muscles: string[];
  equipment: string[];
  levels: string[];
}

export async function apiGetExercises(params: {
  muscle?: string;
  equipment?: string;
  level?: string;
  q?: string;
  lang?: "en" | "hinglish";
  limit?: number;
}) {
  const sp = new URLSearchParams();
  if (params.muscle) sp.set("muscle", params.muscle);
  if (params.equipment) sp.set("equipment", params.equipment);
  if (params.level) sp.set("level", params.level);
  if (params.q) sp.set("q", params.q);
  if (params.lang) sp.set("lang", params.lang);
  sp.set("limit", String(params.limit ?? 50));
  return request<ExercisesListResponse>(`/api/exercises?${sp.toString()}`);
}

export async function apiGetExerciseFilters() {
  return request<ExerciseFiltersResponse>("/api/exercises/filters");
}

export interface CombinedFoodItem {
  food_id: string;
  food_name: string;
  food_category: string;
  food_region: "Indian" | "International";
  calories: number;
  protein: number | null;
  carbohydrates: number | null;
  fat: number | null;
  fiber: number | null;
  sugar: number | null;
  calcium: number | null;
  iron: number | null;
  serving_size: string;
  food_source: string;
  preparation_type: string;
  dietary_tag: string;
}

export interface AiRecommendationSwap {
  food_id: string;
  food_name: string;
  food_category: string;
  food_region: string;
  dietary_tag?: string | null;
  quantity_g: number;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber?: number | null;
  kcal_diff: number;
  reason?: string;
}

export interface AiRecommendationItem {
  food_id: string;
  food_name: string;
  food_category: string;
  food_region: string;
  dietary_tag: string;
  quantity_g: number;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber: number | null;
  similarity_score: number;
  cluster_id: number;
  food_source: string;
  reason: string;
  swaps?: AiRecommendationSwap[];
}

export interface AiRecommendationMeal {
  meal_slot: string;
  title: string;
  time: string;
  target_kcal: number;
  total_calories: number;
  total_protein: number;
  total_carbohydrates: number;
  total_fat: number;
  items: AiRecommendationItem[];
}

export interface AiRecommendationResponse {
  engine: string;
  dataset_pool_size: number;
  clusters_used: number;
  targets: { calories: number; protein: number; carbohydrates: number; fat: number };
  meals: AiRecommendationMeal[];
}

export interface FoodLogEntry {
  id: number;
  food_id: string;
  food_name: string;
  quantity_g: number;
  meal_slot: "breakfast" | "lunch" | "snacks" | "dinner";
  log_date: string;
  calories: number;
  protein: number;
  carbohydrates: number;
  fat: number;
  fiber: number;
}

export async function apiSearchDatasetFoods(params: {
  q?: string;
  region?: string;
  category?: string;
  dietary_tag?: string;
  min_protein?: number;
  max_calories?: number;
  limit?: number;
  offset?: number;
}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.region) sp.set("region", params.region);
  if (params.category) sp.set("category", params.category);
  if (params.dietary_tag) sp.set("dietary_tag", params.dietary_tag);
  if (params.min_protein !== undefined) sp.set("min_protein", String(params.min_protein));
  if (params.max_calories !== undefined) sp.set("max_calories", String(params.max_calories));
  sp.set("limit", String(params.limit ?? 25));
  sp.set("offset", String(params.offset ?? 0));
  return request<{ total: number; count: number; items: CombinedFoodItem[] }>(
    `/api/foods/search?${sp.toString()}`
  );
}

export async function apiGetDatasetCategories() {
  return request<{ regions: string[]; categories: string[] }>("/api/foods/categories");
}

export async function apiGenerateAiRecommendations(payload: {
  goal: "fat_loss" | "muscle_gain" | "maintenance" | "general_fitness" | "weight_gain";
  dietary_preference: "vegetarian" | "vegan" | "non_vegetarian" | "eggetarian";
  cuisine: "indian" | "international" | "both";
  allergies: string[];
  dislikes: string[];
  target_kcal?: number;
  protein_g?: number;
}) {
  return request<AiRecommendationResponse>("/api/recommendations/generate", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiCreateFoodLog(payload: {
  food_id: string;
  quantity_g: number;
  meal_slot: "breakfast" | "lunch" | "snacks" | "dinner";
  log_date?: string;
}) {
  return request<FoodLogEntry>("/api/food-log", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiGetFoodLogs(userId: number, logDate?: string) {
  const sp = logDate ? `?log_date=${encodeURIComponent(logDate)}` : "";
  return request<{
    log_date: string;
    totals: { calories: number; protein: number; carbohydrates: number; fat: number; fiber: number };
    weekly: Array<{ date: string; calories: number; protein: number }>;
    entries: FoodLogEntry[];
  }>(`/api/food-log/${userId}${sp}`);
}

export async function apiDeleteFoodLog(logId: number) {
  return request<{ message: string }>(`/api/food-log/${logId}`, { method: "DELETE" });
}

export async function apiGetDietPreferences() {
  return request<{
    allergies: string[];
    dislikes: string[];
    preferred_cuisine: "indian" | "international" | "both";
    daily_meals: number;
  }>("/api/diet-preferences");
}

export async function apiSaveDietPreferences(payload: {
  allergies: string[];
  dislikes: string[];
  preferred_cuisine: "indian" | "international" | "both";
  daily_meals: number;
}) {
  return request<{ message: string }>("/api/diet-preferences", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export interface SupplementRecord {
  id: string;
  slug: string;
  name: string;
  display_name: string;
  category: string;
  ingredient_or_type: string;
  catalogue_form: string;
  form_verified: boolean;
  description: string;
  claimed_benefits: string[];
  nutrition_per_serving: Record<string, unknown> | null;
  serving_size: string | null;
  allergens: string[];
  safety_notes: string;
  contraindications: string;
  image_url: string | null;
  image_search_url: string | null;
  image_source: string | null;
  reference_search_url: string | null;
  data_status: string;
}

export async function apiGetSupplements(params: {
  q?: string;
  category?: string;
  form?: string;
  limit?: number;
  offset?: number;
}) {
  const sp = new URLSearchParams();
  if (params.q) sp.set("q", params.q);
  if (params.category) sp.set("category", params.category);
  if (params.form) sp.set("form", params.form);
  sp.set("limit", String(params.limit ?? 24));
  sp.set("offset", String(params.offset ?? 0));
  return request<{ total: number; count: number; items: SupplementRecord[] }>(
    `/api/supplements?${sp.toString()}`
  );
}

export async function apiGetSupplementCategories() {
  return request<{ categories: Array<{ category: string; count: number }> }>(
    "/api/supplements/categories"
  );
}

export async function apiGetSupplementById(id: string) {
  return request<SupplementRecord>(`/api/supplements/${encodeURIComponent(id)}`);
}

export interface CvDetectedIssue {
  issue: string;
  count: number;
}

export interface CvWorkoutSessionRecord {
  id: number;
  exercise: string;
  exercise_label: string;
  total_reps: number;
  correct_reps: number;
  incorrect_reps: number;
  duration_sec: number;
  avg_visibility: number;
  avg_fps: number;
  detected_issues: CvDetectedIssue[];
  created_at: string | null;
}

export async function apiSaveCvWorkoutSession(payload: {
  exercise: string;
  total_reps: number;
  correct_reps: number;
  incorrect_reps: number;
  duration_sec: number;
  avg_visibility: number;
  avg_fps: number;
  detected_issues: CvDetectedIssue[];
}) {
  return request<CvWorkoutSessionRecord>("/api/posture/sessions", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function apiGetCvWorkoutSessions(limit = 10) {
  return request<{ sessions: CvWorkoutSessionRecord[] }>(`/api/posture/sessions?limit=${limit}`);
}
