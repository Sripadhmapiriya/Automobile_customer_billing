import React from "react";

export function AutomobileBackdrop() {
  return (
    <div className="pointer-events-none fixed inset-0 overflow-hidden z-0 no-print">
      {/* Subtle Light Blueprint Grid */}
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #E2E8F0 1px, transparent 1px), linear-gradient(to bottom, #E2E8F0 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />

      {/* Top-Right Rotating Spoked Bike Wheel */}
      <svg
        className="absolute -top-20 -right-20 w-72 h-72 text-slate-900/[0.045] animate-spin"
        style={{ animationDuration: "50s" }}
        viewBox="0 0 120 120"
        fill="none"
      >
        <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="6" />
        <circle
          cx="60"
          cy="60"
          r="38"
          stroke="currentColor"
          strokeWidth="2"
          strokeDasharray="6 6"
        />
        <circle cx="60" cy="60" r="12" stroke="#FF4D15" strokeWidth="4" />
        <path
          d="M60 8 V112 M8 60 H112 M23 23 L97 97 M97 23 L23 97"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>

      {/* Bottom-Right Floating Wrench */}
      <svg
        className="absolute bottom-6 right-8 w-40 h-40 text-slate-900/[0.05] animate-float-slow"
        viewBox="0 0 120 120"
        fill="none"
      >
        <path
          d="M84 22a18 18 0 0 0-22 22L28 78a8 8 0 0 0 11 11l34-34a18 18 0 0 0 22-22l-10 10-8-8 7-13z"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="84" r="2.5" fill="#FF4D15" />
      </svg>

      {/* Bottom-Center-Left Floating Piston / Spark Plug */}
      <svg
        className="hidden lg:block absolute bottom-8 left-[280px] w-36 h-36 text-slate-900/[0.045] animate-float-slow"
        style={{ animationDelay: "1.8s" }}
        viewBox="0 0 120 120"
        fill="none"
      >
        <rect
          x="44"
          y="18"
          width="32"
          height="16"
          rx="4"
          stroke="currentColor"
          strokeWidth="3.5"
        />
        <path d="M40 34 H80 V58 H40 Z" stroke="currentColor" strokeWidth="3.5" />
        <path d="M52 58 V90 M68 58 V90" stroke="currentColor" strokeWidth="3.5" />
        <circle cx="60" cy="96" r="10" stroke="#FF4D15" strokeWidth="3.5" />
      </svg>
    </div>
  );
}
