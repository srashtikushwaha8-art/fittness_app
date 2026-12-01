import React from "react";

export const BackgroundBlobs: React.FC = () => {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      <div className="absolute -top-24 -right-24 w-64 h-64 rounded-full bg-blue-100/60 blur-3xl" />
      <div className="absolute top-1/3 -left-24 w-56 h-56 rounded-full bg-sky-100/50 blur-3xl" />
    </div>
  );
};
