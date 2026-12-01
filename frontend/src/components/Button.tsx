import React from "react";
import { ArrowRight } from "lucide-react";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "ghost" | "soft";
  showArrow?: boolean;
  fullWidth?: boolean;
}

export const Button: React.FC<ButtonProps> = ({
  children,
  variant = "primary",
  showArrow = true,
  fullWidth = true,
  className = "",
  ...rest
}) => {
  const base =
    "inline-flex items-center justify-center gap-2 font-semibold text-sm rounded-full min-h-[48px] px-6 transition-all duration-150 active:scale-[0.98] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50 disabled:cursor-not-allowed";

  const variants = {
    primary:
      "bg-blue-600 hover:bg-blue-700 text-white shadow-sm shadow-blue-600/20",
    ghost:
      "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50",
    soft:
      "bg-blue-50 text-blue-700 border border-blue-200 hover:bg-blue-100",
  };

  return (
    <button
      className={`${base} ${variants[variant]} ${fullWidth ? "w-full" : ""} ${className}`}
      {...rest}
    >
      <span>{children}</span>
      {showArrow && <ArrowRight className="w-4 h-4 shrink-0" />}
    </button>
  );
};
