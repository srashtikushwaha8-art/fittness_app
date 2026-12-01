import React, { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  leftIcon?: React.ReactNode;
}

export const Input: React.FC<InputProps> = ({
  label,
  error,
  leftIcon,
  type = "text",
  id,
  className = "",
  ...rest
}) => {
  const [showPassword, setShowPassword] = useState(false);
  const inputId = id || label.toLowerCase().replace(/\s+/g, "-");
  const isPassword = type === "password";
  const resolvedType = isPassword && showPassword ? "text" : type;

  return (
    <div className="w-full">
      <label
        htmlFor={inputId}
        className="block text-xs font-semibold text-slate-700 mb-1.5 ml-0.5"
      >
        {label}
      </label>
      <div
        className={`relative flex items-center rounded-xl inset-field transition-all focus-within:ring-2 focus-within:ring-blue-500/20 focus-within:border-blue-500 ${
          error ? "border-red-400" : ""
        }`}
      >
        {leftIcon && (
          <span className="pl-3.5 text-slate-400 flex items-center shrink-0">
            {leftIcon}
          </span>
        )}
        <input
          id={inputId}
          type={resolvedType}
          className={`w-full bg-transparent text-sm text-slate-900 placeholder-slate-400 py-3 px-3.5 rounded-xl focus:outline-none ${
            isPassword ? "pr-11" : ""
          } ${className}`}
          {...rest}
        />
        {isPassword && (
          <button
            type="button"
            onClick={() => setShowPassword((p) => !p)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-3 p-1.5 text-slate-400 hover:text-slate-600 rounded-lg"
          >
            {showPassword ? (
              <EyeOff className="w-4 h-4" />
            ) : (
              <Eye className="w-4 h-4" />
            )}
          </button>
        )}
      </div>
      {error && (
        <p role="alert" className="text-xs text-red-600 mt-1 ml-1">
          {error}
        </p>
      )}
    </div>
  );
};
