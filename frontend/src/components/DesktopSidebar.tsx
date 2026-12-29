import React from "react";
import {
  Activity,
  BarChart2,
  Camera,
  Dumbbell,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import { MainTabId, PersonProfile } from "../types";

interface DesktopSidebarProps {
  activeTab: MainTabId;
  onChange: (tab: MainTabId) => void;
  profile: PersonProfile;
}

const NAV_ITEMS: Array<{ id: MainTabId; label: string; icon: React.ReactNode }> = [
  { id: "home", label: "Dashboard", icon: <Dumbbell className="w-[18px] h-[18px]" /> },
  { id: "exercises", label: "Exercises", icon: <Activity className="w-[18px] h-[18px]" /> },
  { id: "report", label: "Report & Habits", icon: <BarChart2 className="w-[18px] h-[18px]" /> },
  { id: "meals", label: "Food & Diet", icon: <UtensilsCrossed className="w-[18px] h-[18px]" /> },
  { id: "cv_ai", label: "AI & CV Studio", icon: <Camera className="w-[18px] h-[18px]" /> },
  { id: "shop", label: "Supplements", icon: <ShoppingBag className="w-[18px] h-[18px]" /> },
  { id: "settings", label: "Settings & DB", icon: <Settings className="w-[18px] h-[18px]" /> },
];

export const DesktopSidebar: React.FC<DesktopSidebarProps> = ({
  activeTab,
  onChange,
  profile,
}) => {
  const goalLabel = (profile.goal || "general_fitness").replace(/_/g, " ");

  return (
    <aside
      aria-label="Desktop navigation"
      className="hidden md:flex md:flex-col md:w-64 lg:w-72 shrink-0 bg-white/95 backdrop-blur-md border-r border-slate-200/90 sticky top-0 h-[100dvh] z-30"
    >
      {/* Brand Header */}
      <div className="px-6 py-6 border-b border-slate-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-slate-900 to-emerald-700 text-white flex items-center justify-center font-black text-base shadow-sm">
            D
          </div>
          <div>
            <p className="text-lg font-extrabold tracking-tight text-slate-900 leading-none">
              DOJO
            </p>
            <p className="text-[11px] font-medium text-slate-500 mt-0.5">
              AI Fitness Studio
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto no-scrollbar">
        {NAV_ITEMS.map((item) => {
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={active ? "page" : undefined}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                active
                  ? "bg-blue-600 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Profile Footer */}
      <div className="p-4 border-t border-slate-100">
        <button
          type="button"
          onClick={() => onChange("settings")}
          className="w-full flex items-center gap-3 p-2.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200/70 transition-colors text-left"
        >
          <div className="w-9 h-9 rounded-full bg-blue-100 text-blue-700 font-extrabold text-sm flex items-center justify-center shrink-0">
            {(profile.name || "U").slice(0, 1).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-900 truncate">
              {profile.name || "Member"}
            </p>
            <p className="text-[10px] text-slate-500 capitalize truncate">
              {goalLabel}
            </p>
          </div>
        </button>
      </div>
    </aside>
  );
};
