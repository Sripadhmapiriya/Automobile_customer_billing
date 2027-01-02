import React from "react";

export function MotokraftLoader({
  label = "Loading Kiwi Automobile Software...",
}: {
  label?: string;
}) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-10">
      <div className="relative w-40 h-24 flex items-center justify-center">
        <svg
          className="w-40 h-24"
          viewBox="0 0 160 88"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
        >
          {/* Speed Wind Lines */}
          <line
            x1="8"
            y1="26"
            x2="28"
            y2="26"
            stroke="#7CB338"
            strokeWidth="2.5"
            strokeLinecap="round"
            className="animate-pulse"
          />
          <line
            x1="4"
            y1="36"
            x2="22"
            y2="36"
            stroke="#94A3B8"
            strokeWidth="2"
            strokeLinecap="round"
            className="animate-pulse"
          />

          {/* Riding Motorcycle */}
          <g className="animate-bike-ride">
            {/* Headlight Beam */}
            <polygon
              points="116,31 152,20 152,44"
              fill="#FBBF24"
              opacity="0.18"
            />

            {/* Rear Wheel */}
            <g
              style={{ transformOrigin: "44px 56px" }}
              className="animate-spin [animation-duration:0.65s]"
            >
              <circle cx="44" cy="56" r="14" stroke="#0F1115" strokeWidth="4" />
              <circle cx="44" cy="56" r="4.5" fill="#7CB338" />
              <path
                d="M44 42 V70 M30 56 H58 M34 46 L54 66 M54 46 L34 66"
                stroke="#64748B"
                strokeWidth="1.5"
              />
            </g>

            {/* Front Wheel */}
            <g
              style={{ transformOrigin: "118px 56px" }}
              className="animate-spin [animation-duration:0.65s]"
            >
              <circle cx="118" cy="56" r="14" stroke="#0F1115" strokeWidth="4" />
              <circle cx="118" cy="56" r="4.5" fill="#7CB338" />
              <path
                d="M118 42 V70 M104 56 H132 M108 46 L128 66 M128 46 L108 66"
                stroke="#64748B"
                strokeWidth="1.5"
              />
            </g>

            {/* Frame & Exhaust */}
            <path
              d="M44 56 L70 56 L86 34 L106 34 L118 56"
              stroke="#0F1115"
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M34 52 L60 54"
              stroke="#64748B"
              strokeWidth="3.5"
              strokeLinecap="round"
            />

            {/* Coral Fuel Tank */}
            <path
              d="M68 35 C74 26 90 26 96 34 L86 44 L66 44 Z"
              fill="#7CB338"
            />

            {/* Seat & Handlebar */}
            <path
              d="M48 38 L68 38 M100 24 L108 34"
              stroke="#0F1115"
              strokeWidth="4"
              strokeLinecap="round"
            />

            {/* Headlight */}
            <circle cx="112" cy="31" r="3.5" fill="#FBBF24" />
          </g>

          {/* Moving Dashed Road */}
          <line
            x1="12"
            y1="74"
            x2="148"
            y2="74"
            stroke="#CBD5E1"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray="10 8"
            className="animate-road-stream"
          />
        </svg>
      </div>

      {label && (
        <p className="text-xs font-semibold text-slate-600 tracking-wide animate-pulse">
          {label}
        </p>
      )}
    </div>
  );
}
