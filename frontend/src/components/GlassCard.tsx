import React from "react";

interface GlassCardProps {
  children: React.ReactNode;
  className?: string;
  glow?: boolean;
}

export const GlassCard: React.FC<GlassCardProps> = ({
  children,
  className = "",
  glow = false,
}) => {
  return (
    <div
      className={`glass-card rounded-2xl ${
        glow ? "border-blue-200 ring-1 ring-blue-100 shadow-sm" : ""
      } ${className}`}
    >
      {children}
    </div>
  );
};
