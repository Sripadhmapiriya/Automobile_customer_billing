import React from "react";

export function MotorcycleAnimatedSvg({ className = "w-20 h-12" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      {/* Rear Wheel */}
      <g style={{ transformOrigin: "26px 46px" }} className="animate-spin [animation-duration:6s]">
        <circle cx="26" cy="46" r="13" stroke="currentColor" strokeWidth="3.2" />
        <circle cx="26" cy="46" r="4" fill="#7CB338" />
        <path d="M26 33 V59 M13 46 H39" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
      </g>

      {/* Front Wheel */}
      <g style={{ transformOrigin: "94px 46px" }} className="animate-spin [animation-duration:6s]">
        <circle cx="94" cy="46" r="13" stroke="currentColor" strokeWidth="3.2" />
        <circle cx="94" cy="46" r="4" fill="#7CB338" />
        <path d="M94 33 V59 M81 46 H107" stroke="currentColor" strokeWidth="1.4" opacity="0.5" />
      </g>

      {/* Frame & Tank */}
      <path
        d="M26 46 L48 46 L64 26 L82 26 L94 46"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Fuel Tank */}
      <path
        d="M48 27 C52 21 65 21 71 26 L62 34 L46 34 Z"
        fill="#7CB338"
      />
      {/* Seat & Handlebar */}
      <path
        d="M32 30 L48 30 M78 18 L85 26"
        stroke="currentColor"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
      {/* Headlight glow */}
      <circle cx="88" cy="24" r="3" fill="#FBBF24" className="animate-pulse" />
    </svg>
  );
}

export function WheelSpinnerSvg({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg
      className={`${className} animate-spin [animation-duration:8s]`}
      viewBox="0 0 32 32"
      fill="none"
    >
      <circle cx="16" cy="16" r="12" stroke="currentColor" strokeWidth="2.5" />
      <circle cx="16" cy="16" r="3.5" fill="#7CB338" />
      <path
        d="M16 4 V28 M4 16 H28 M7.5 7.5 L24.5 24.5 M24.5 7.5 L7.5 24.5"
        stroke="currentColor"
        strokeWidth="1.5"
        opacity="0.6"
      />
    </svg>
  );
}
