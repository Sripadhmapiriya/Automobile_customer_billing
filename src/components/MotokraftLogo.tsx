import React from "react";

export function MotokraftLogo({
  size = 36,
  showText = true,
  lightText = true,
}: {
  size?: number;
  showText?: boolean;
  lightText?: boolean;
}) {
  return (
    <div className="flex items-center gap-3 select-none">
      <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
      >
        <rect width="48" height="48" rx="14" fill="#FF4D15" />
        <path
          d="M11 33V15L19.5 24.5L24 18L28.5 24.5L37 15V33"
          stroke="#FFFFFF"
          strokeWidth="3.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="24" cy="34.5" r="2.5" fill="#131722" />
      </svg>
      {showText && (
        <div className="leading-tight">
          <div
            className={`text-[15px] font-bold tracking-tight ${
              lightText ? "text-white" : "text-[#141824]"
            }`}
          >
            Motokraft
          </div>
          <div
            className={`text-[11px] font-medium ${
              lightText ? "text-slate-400" : "text-slate-500"
            }`}
          >
            Service &amp; Billing
          </div>
        </div>
      )}
    </div>
  );
}
