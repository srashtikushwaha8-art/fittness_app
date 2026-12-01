import React, { useEffect, useState } from "react";
import { Bot, Camera, CheckCircle2, Smartphone } from "lucide-react";
import { BackgroundBlobs } from "./components/BackgroundBlobs";
import { BottomNav } from "./components/BottomNav";
import { DEFAULT_HABITS, DEFAULT_TASKS } from "./data/appData";
import { apiGetProfile, apiGetTrackerState, apiSaveTrackerState, apiSendOtp, OtpSendResult } from "./services/api";
import { AIAssistantScreen } from "./screens/AIAssistantScreen";
import { ExercisesScreen } from "./screens/ExercisesScreen";
import { ForgotPasswordScreen } from "./screens/ForgotPasswordScreen";
import { HomeJournalScreen } from "./screens/HomeJournalScreen";
import { LoginScreen } from "./screens/LoginScreen";
import { MealTrackerScreen } from "./screens/MealTrackerScreen";
import { OpenCVScreen } from "./screens/OpenCVScreen";
import { OtpScreen } from "./screens/OtpScreen";
import { PersonRegistrationScreen } from "./screens/PersonRegistrationScreen";
import { RegisterScreen } from "./screens/RegisterScreen";
import { ReportScreen } from "./screens/ReportScreen";
import { SettingsScreen } from "./screens/SettingsScreen";
import { ShopScreen } from "./screens/ShopScreen";
import { SplashScreen } from "./screens/SplashScreen";
import {
  AUTH_SCREENS,
  AuthScreenId,
  CartItem,
  DailyTask,
  Habit,
  MainTabId,
  MealTrackerConfig,
  MindsetCheckIn,
  PersonProfile,
  Product,
} from "./types";

const STORAGE_KEYS = {
  habits: "fitwise_habits_v1",
  tasks: "fitwise_tasks_v1",
  mindset: "fitwise_mindset_v1",
  profile: "fitwise_profile_v1",
  weightLogs: "fitwise_weight_logs_v1",
  mealLogs: "fitwise_meal_logs_v1",
};

const DEFAULT_WEIGHT_LOGS = [
  { day: "23", kg: 74.5 },
  { day: "24", kg: 74.2 },
  { day: "25", kg: 73.8 },
  { day: "26", kg: 73.6 },
  { day: "27", kg: 73.4 },
  { day: "28", kg: 73.1 },
  { day: "29", kg: 72.9 },
];

const DEFAULT_MEAL_STATE: { config: MealTrackerConfig; loggedIds: string[] } = {
  config: {
    mealsPerDay: 4,
    diet: "vegetarian",
    budget: "moderate",
    goal: "muscle_building",
  },
  loggedIds: [],
};

const ACTIVE_DAY_INDEX = 19; // Day 20 of 28 (Week 3)

const DEFAULT_PROFILE: PersonProfile = {
  name: "Aarav",
  gender: "male",
  dateOfBirth: "2000-05-15",
  heightCm: 176,
  weightKg: 73.6,
  targetWeightKg: 70,
  goal: "muscle_building",
  workoutsPerMonth: 16,
  workoutDurationMin: 30,
};

function loadFromStorage<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function App() {
  const [appMode, setAppMode] = useState<"auth" | "main">("auth");
  const [authScreen, setAuthScreen] = useState<AuthScreenId>("splash");
  const [mainTab, setMainTab] = useState<MainTabId>("home");
  const [cvAiMode, setCvAiMode] = useState<"opencv" | "assistant">("opencv");

  const [profile, setProfile] = useState<PersonProfile>(() =>
    loadFromStorage<PersonProfile>(STORAGE_KEYS.profile, DEFAULT_PROFILE)
  );

  const [userId, setUserId] = useState<number | null>(null);
  const [contactForOtp, setContactForOtp] = useState<string>("");
  const [otpDelivery, setOtpDelivery] = useState<OtpSendResult | null>(null);
  const [otpPurpose, setOtpPurpose] = useState<"login" | "register" | "reset">("login");
  const [verifiedResetCode, setVerifiedResetCode] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [coachPrompt, setCoachPrompt] = useState<string | null>(null);
  const [cartItems, setCartItems] = useState<CartItem[]>([]);

  // Reference D: Tracker State (persisted in localStorage)
  const [habits, setHabits] = useState<Habit[]>(() =>
    loadFromStorage<Habit[]>(STORAGE_KEYS.habits, DEFAULT_HABITS)
  );
  const [tasks, setTasks] = useState<DailyTask[]>(() =>
    loadFromStorage<DailyTask[]>(STORAGE_KEYS.tasks, DEFAULT_TASKS)
  );
  const [mindset, setMindset] = useState<MindsetCheckIn>(() =>
    loadFromStorage<MindsetCheckIn>(STORAGE_KEYS.mindset, {
      energy: 4,
      focus: 4,
      motivation: 5,
    })
  );
  const [weightLogs, setWeightLogs] = useState<Array<{ day: string; kg: number }>>(() =>
    loadFromStorage(STORAGE_KEYS.weightLogs, DEFAULT_WEIGHT_LOGS)
  );
  const [mealLogs, setMealLogs] = useState<{ config: MealTrackerConfig; loggedIds: string[] }>(() =>
    loadFromStorage(STORAGE_KEYS.mealLogs, DEFAULT_MEAL_STATE)
  );

  const hydrateTrackerFromBackend = async () => {
    try {
      const state = await apiGetTrackerState();
      if (state.habits) setHabits(state.habits);
      if (state.tasks) setTasks(state.tasks);
      if (state.mindset) setMindset(state.mindset);
      if (state.weight_logs) setWeightLogs(state.weight_logs);
      if (state.meal_logs) setMealLogs(state.meal_logs);
    } catch {
      // Unauthenticated preview mode uses localStorage
    }
  };

  useEffect(() => {
    hydrateTrackerFromBackend();
  }, []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.habits, JSON.stringify(habits));
    localStorage.setItem(STORAGE_KEYS.tasks, JSON.stringify(tasks));
    localStorage.setItem(STORAGE_KEYS.mindset, JSON.stringify(mindset));
    localStorage.setItem(STORAGE_KEYS.weightLogs, JSON.stringify(weightLogs));
    localStorage.setItem(STORAGE_KEYS.mealLogs, JSON.stringify(mealLogs));

    const timer = setTimeout(() => {
      apiSaveTrackerState({
        habits,
        tasks,
        mindset,
        weight_logs: weightLogs,
        meal_logs: mealLogs,
      }).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [habits, tasks, mindset, weightLogs, mealLogs]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(profile));
  }, [profile]);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3000);
  };

  const handleToggleHabitCell = (habitId: string, dayIdx: number) => {
    setHabits((prev) =>
      prev.map((h) =>
        h.id === habitId
          ? { ...h, days: h.days.map((val, idx) => (idx === dayIdx ? !val : val)) }
          : h
      )
    );
  };

  const handleAddHabit = (name: string) => {
    const newHabit: Habit = {
      id: `h-${Date.now()}`,
      name,
      icon: "✨",
      days: Array(28).fill(false),
    };
    setHabits((prev) => [...prev, newHabit]);
    notify(`Added habit "${name}"`);
  };

  const handleRemoveHabit = (habitId: string) => {
    setHabits((prev) => prev.filter((h) => h.id !== habitId));
  };

  const handleToggleTask = (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t))
    );
  };

  const handleAddToCart = (product: Product) => {
    setCartItems((prev) => {
      const existing = prev.find((item) => item.product.id === product.id);
      if (existing) {
        return prev.map((item) =>
          item.product.id === product.id
            ? { ...item, quantity: item.quantity + 1 }
            : item
        );
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  return (
    <div className="min-h-[100dvh] bg-[#E2E8F0] text-slate-900 flex flex-col items-center justify-center sm:py-6 sm:px-4">
      {/* Top Preview Switcher Bar */}
      <div className="w-full max-w-[440px] mb-3 px-3 sm:px-0 pt-3 sm:pt-0">
        <div className="flex items-center justify-between text-[11px] text-slate-600 mb-2 px-1">
          <span className="inline-flex items-center gap-1.5 font-semibold text-blue-700">
            <Smartphone className="w-3.5 h-3.5" />
            DOJO • {appMode === "auth" ? "Auth & Setup" : "Main App"}
          </span>

          <div className="flex items-center gap-1 bg-white p-0.5 rounded-full border border-slate-200 shadow-sm">
            <button
              type="button"
              onClick={() => setAppMode("auth")}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all ${
                appMode === "auth" ? "bg-blue-600 text-white" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Auth Flow
            </button>
            <button
              type="button"
              onClick={() => setAppMode("main")}
              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold transition-all ${
                appMode === "main" ? "bg-blue-600 text-white" : "text-slate-500 hover:text-slate-900"
              }`}
            >
              Main App
            </button>
          </div>
        </div>

        {appMode === "auth" && (
          <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {AUTH_SCREENS.map((item) => {
              const active = item.id === authScreen;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setAuthScreen(item.id)}
                  className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium transition-all border ${
                    active
                      ? "bg-blue-600 text-white border-blue-600 font-semibold shadow-sm"
                      : "bg-white text-slate-600 border-slate-200 hover:text-slate-900"
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Mobile-First Viewport Frame (375px - 420px) */}
      <div className="relative w-full max-w-[420px] min-h-[700px] max-h-[840px] sm:rounded-[38px] bg-[#F5F7FA] sm:border sm:border-slate-300/80 sm:shadow-[0_24px_60px_rgba(15,23,42,0.18)] overflow-hidden flex flex-col">
        <BackgroundBlobs />

        {/* Floating Toast */}
        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="absolute top-4 left-4 right-4 z-50 flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-slate-900 text-white text-xs font-medium shadow-lg"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{toast}</span>
          </div>
        )}

        {/* Scrollable Screen Content */}
        <main className="relative z-10 flex-1 flex flex-col overflow-y-auto no-scrollbar">
          {appMode === "auth" ? (
            <>
              {authScreen === "splash" && (
                <SplashScreen
                  onNext={() => setAuthScreen("register")}
                  onLogin={() => setAuthScreen("login")}
                />
              )}

              {authScreen === "register" && (
                <RegisterScreen
                  onSwitchToLogin={() => setAuthScreen("login")}
                  onSuccess={async (phone, fullName) => {
                    setProfile((prev) => ({ ...prev, name: fullName || prev.name }));
                    setContactForOtp(phone);
                    setOtpPurpose("register");
                    try {
                      const otpRes = await apiSendOtp(phone, "register");
                      setOtpDelivery(otpRes);
                      notify("OTP sent to your mobile & email!");
                      setAuthScreen("otp");
                    } catch (err) {
                      notify(err instanceof Error ? err.message : "Could not send OTP");
                    }
                  }}
                />
              )}

              {authScreen === "login" && (
                <LoginScreen
                  onSwitchToRegister={() => setAuthScreen("register")}
                  onForgotPassword={() => setAuthScreen("forgot-password")}
                  onOtpSent={(mobile, delivery) => {
                    setContactForOtp(mobile);
                    setOtpPurpose("login");
                    setOtpDelivery(delivery);
                    notify("OTP sent to your mobile & email!");
                    setAuthScreen("otp");
                  }}
                  onSuccess={async (user, hasProfile) => {
                    setUserId(user.id);
                    setProfile((prev) => ({ ...prev, name: user.name }));
                    if (hasProfile) {
                      try {
                        const saved = await apiGetProfile();
                        setProfile((prev) => ({
                          ...prev,
                          name: user.name,
                          dateOfBirth: saved.date_of_birth || prev.dateOfBirth,
                          gender: saved.sex === "female" ? "female" : "male",
                          heightCm: saved.height_cm ?? prev.heightCm,
                          weightKg: saved.weight_kg ?? prev.weightKg,
                        }));
                      } catch {
                        // Keep local profile on transient error
                      }
                      hydrateTrackerFromBackend();
                      setAppMode("main");
                      setMainTab("home");
                      notify(`Welcome back, ${user.name}!`);
                    } else {
                      notify(`Welcome ${user.name}! Complete your profile.`);
                      setAuthScreen("person-registration");
                    }
                  }}
                />
              )}

              {authScreen === "forgot-password" && (
                <ForgotPasswordScreen
                  resetEmail={verifiedResetCode ? contactForOtp : null}
                  verifiedCode={verifiedResetCode}
                  onBack={() => {
                    setVerifiedResetCode(null);
                    setAuthScreen("login");
                  }}
                  onSendOtp={(contact, delivery) => {
                    setContactForOtp(contact);
                    setOtpPurpose("reset");
                    setVerifiedResetCode(null);
                    setOtpDelivery(delivery);
                    notify("Reset OTP sent!");
                    setAuthScreen("otp");
                  }}
                  onResetComplete={() => {
                    setVerifiedResetCode(null);
                    notify("Password updated! Please log in.");
                    setAuthScreen("login");
                  }}
                />
              )}

              {authScreen === "otp" && (
                <OtpScreen
                  contactValue={contactForOtp}
                  maskedPhone={otpDelivery?.masked_phone}
                  maskedEmail={otpDelivery?.masked_email}
                  smsSent={otpDelivery?.sms_sent}
                  emailSent={otpDelivery?.email_sent}
                  purpose={otpPurpose}
                  expiresInSeconds={otpDelivery?.expires_in}
                  cooldownSeconds={otpDelivery?.cooldown_seconds}
                  onResendOtp={async () => {
                    const res = await apiSendOtp(contactForOtp, otpPurpose);
                    setOtpDelivery(res);
                    notify("New OTP sent to your mobile & email!");
                  }}
                  onBack={() =>
                    setAuthScreen(
                      otpPurpose === "reset"
                        ? "forgot-password"
                        : otpPurpose === "login"
                        ? "login"
                        : "register"
                    )
                  }
                  onVerifySuccess={async (verifiedCode, result) => {
                    notify("OTP Verified!");
                    if (otpPurpose === "reset") {
                      setVerifiedResetCode(verifiedCode);
                      setAuthScreen("forgot-password");
                    } else if (otpPurpose === "login" && result.user) {
                      setUserId(result.user.id);
                      setProfile((prev) => ({ ...prev, name: result.user!.name }));
                      if (result.has_profile) {
                        try {
                          const saved = await apiGetProfile();
                          setProfile((prev) => ({
                            ...prev,
                            name: result.user!.name,
                            dateOfBirth: saved.date_of_birth || prev.dateOfBirth,
                            gender: saved.sex === "female" ? "female" : "male",
                            heightCm: saved.height_cm ?? prev.heightCm,
                            weightKg: saved.weight_kg ?? prev.weightKg,
                          }));
                        } catch {}
                        hydrateTrackerFromBackend();
                        setAppMode("main");
                        setMainTab("home");
                        notify(`Welcome back, ${result.user.name}!`);
                      } else {
                        setAuthScreen("person-registration");
                      }
                    } else {
                      setAuthScreen("person-registration");
                    }
                  }}
                />
              )}

              {authScreen === "person-registration" && (
                <PersonRegistrationScreen
                  initialProfile={profile}
                  onBack={() => setAuthScreen("otp")}
                  onComplete={(updatedProfile) => {
                    setProfile(updatedProfile);
                    setAppMode("main");
                    setMainTab("home");
                    notify(`Welcome ${updatedProfile.name}! Your DOJO journal is ready.`);
                  }}
                />
              )}
            </>
          ) : (
            <>
              {mainTab === "home" && (
                <HomeJournalScreen
                  profile={profile}
                  onOpenSettings={() => setMainTab("settings")}
                  onOpenOpenCV={() => {
                    setCvAiMode("opencv");
                    setMainTab("cv_ai");
                  }}
                  onOpenExercises={() => setMainTab("exercises")}
                />
              )}

              {mainTab === "exercises" && (
                <ExercisesScreen onBack={() => setMainTab("home")} />
              )}

              {mainTab === "report" && (
                <ReportScreen
                  habits={habits}
                  tasks={tasks}
                  mindset={mindset}
                  activeDayIndex={ACTIVE_DAY_INDEX}
                  weightLogs={weightLogs}
                  onAddWeightLog={(kg) => {
                    const dayLabel = String(new Date().getDate());
                    setWeightLogs((prev) => [...prev.slice(-6), { day: dayLabel, kg }]);
                    notify(`Logged weight: ${kg} kg`);
                  }}
                  onToggleHabitCell={handleToggleHabitCell}
                  onAddHabit={handleAddHabit}
                  onRemoveHabit={handleRemoveHabit}
                  onToggleTask={handleToggleTask}
                  onUpdateMindset={setMindset}
                />
              )}

              {mainTab === "meals" && (
                <MealTrackerScreen
                  userId={userId}
                  savedConfig={mealLogs.config}
                  savedLoggedIds={mealLogs.loggedIds}
                  onSaveMealState={(config, loggedIds) => setMealLogs({ config, loggedIds })}
                />
              )}

              {mainTab === "cv_ai" && (
                <div className="flex flex-col h-full bg-[#F5F7FA]">
                  <div className="px-4 pt-3">
                    <div className="grid grid-cols-2 gap-1.5 bg-slate-200/70 p-1 rounded-2xl">
                      <button
                        type="button"
                        onClick={() => setCvAiMode("opencv")}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                          cvAiMode === "opencv"
                            ? "bg-white text-blue-600 shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5" />
                        OpenCV Posture
                      </button>
                      <button
                        type="button"
                        onClick={() => setCvAiMode("assistant")}
                        className={`flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                          cvAiMode === "assistant"
                            ? "bg-white text-blue-600 shadow-sm"
                            : "text-slate-600 hover:text-slate-900"
                        }`}
                      >
                        <Bot className="w-3.5 h-3.5" />
                        AI Assistant
                      </button>
                    </div>
                  </div>

                  <div className="flex-1 min-h-0">
                    {cvAiMode === "opencv" ? (
                      <OpenCVScreen />
                    ) : (
                      <AIAssistantScreen
                        profile={profile}
                        initialPrompt={coachPrompt}
                        onClearInitialPrompt={() => setCoachPrompt(null)}
                      />
                    )}
                  </div>
                </div>
              )}

              {mainTab === "shop" && (
                <ShopScreen
                  cartItems={cartItems}
                  onAddToCart={handleAddToCart}
                  onNotify={notify}
                />
              )}

              {mainTab === "settings" && (
                <SettingsScreen
                  profile={profile}
                  onReplayAuth={() => {
                    setAppMode("auth");
                    setAuthScreen("login");
                  }}
                  onNotify={notify}
                />
              )}
            </>
          )}
        </main>

        {appMode === "main" && (
          <BottomNav activeTab={mainTab} onChange={setMainTab} />
        )}
      </div>
    </div>
  );
}

export default App;
