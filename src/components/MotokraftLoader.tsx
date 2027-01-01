import React from "react";

export function MotokraftLoader({ label = "Loading Motokraft..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3.5 py-10">
      <div className="relative w-16 h-16 flex items-center justify-center">
        {/* Outer spinning coral arc SVG */}
        <svg
          className="w-16 h-16 animate-spin"
          style={{ animationDuration: "1.1s" }}
          viewBox="0 0 64 64"
          fill="none"
        >
          <circle
            cx="32"
            cy="32"
            r="28"
            stroke="#E2E8F0"
            strokeWidth="4"
          />
          <path
            d="M32 4 A28 28 0 0 1 60 32"
            stroke="#FF4D15"
            strokeWidth="4.5"
            strokeLinecap="round"
          />
        </svg>

        {/* Inner Motokraft Gear/M Emblem SVG */}
        <svg
          className="w-8 h-8 absolute"
          viewBox="0 0 48 48"
          fill="none"
        >
          <rect width="48" height="48" rx="14" fill="#131722" />
          <path
            d="M12 32V16L19.5 24.5L24 18.5L28.5 24.5L36 16V32"
            stroke="#FF4D15"
            strokeWidth="3.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>

      {label && (
        <p className="text-xs font-semibold text-slate-500 tracking-wide animate-pulse">
          {label}
        </p>
      )}
    </div>
  );
}
