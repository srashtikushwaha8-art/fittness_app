import React from "react";

interface AuthToggleProps {
  mode: "login" | "register";
  onChange: (mode: "login" | "register") => void;
}

export const AuthToggle: React.FC<AuthToggleProps> = ({ mode, onChange }) => {
  return (
    <div
      role="tablist"
      aria-label="Authentication mode"
      className="inline-flex p-1 rounded-full bg-slate-100 border border-slate-200 w-full max-w-[240px] mx-auto"
    >
      <button
        type="button"
        role="tab"
        aria-selected={mode === "login"}
        onClick={() => onChange("login")}
        className={`flex-1 py-2 text-xs font-semibold rounded-full transition-all ${
          mode === "login"
            ? "bg-white text-slate-900 shadow-sm"
            : "text-slate-500 hover:text-slate-800"
        }`}
      >
        Login
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={mode === "register"}
        onClick={() => onChange("register")}
        className={`flex-1 py-2 text-xs font-semibold rounded-full transition-all ${
          mode === "register"
            ? "bg-white text-slate-900 shadow-sm"
            : "text-slate-500 hover:text-slate-800"
        }`}
      >
        Register
      </button>
    </div>
  );
};
