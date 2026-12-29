import React from "react";
import {
  BarChart2,
  Camera,
  Dumbbell,
  Settings,
  ShoppingBag,
  UtensilsCrossed,
} from "lucide-react";
import { MainTabId } from "../types";

interface BottomNavProps {
  activeTab: MainTabId;
  onChange: (tab: MainTabId) => void;
}

const NAV_ITEMS: Array<{ id: MainTabId; label: string; icon: React.ReactNode }> = [
  { id: "home", label: "Home", icon: <Dumbbell className="w-[18px] h-[18px]" /> },
  { id: "report", label: "Report", icon: <BarChart2 className="w-[18px] h-[18px]" /> },
  { id: "meals", label: "Meals", icon: <UtensilsCrossed className="w-[18px] h-[18px]" /> },
  { id: "cv_ai", label: "AI & CV", icon: <Camera className="w-[18px] h-[18px]" /> },
  { id: "shop", label: "Shop", icon: <ShoppingBag className="w-[18px] h-[18px]" /> },
  { id: "settings", label: "Settings", icon: <Settings className="w-[18px] h-[18px]" /> },
];

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onChange }) => {
  return (
    <nav
      aria-label="Main navigation"
      className="md:hidden sticky bottom-0 z-30 bg-white/95 backdrop-blur-md border-t border-slate-200 px-1 py-1.5"
    >
      <div className="grid grid-cols-6 items-center">
        {NAV_ITEMS.map((item) => {
          const active = item.id === activeTab;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onChange(item.id)}
              aria-current={active ? "page" : undefined}
              className={`flex flex-col items-center justify-center gap-0.5 py-1.5 rounded-xl transition-all ${
                active
                  ? "text-blue-600 font-semibold"
                  : "text-slate-400 hover:text-slate-700"
              }`}
            >
              {item.icon}
              <span className="text-[10px] leading-tight">{item.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
