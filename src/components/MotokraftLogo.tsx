import React from "react";

export function MotokraftLogo({
  size = 38,
  showText = true,
  lightText = true,
}: {
  size?: number;
  showText?: boolean;
  lightText?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/logo.png"
        alt="Kiwi Automobile Software"
        width={size}
        height={size}
        style={{ width: size, height: size }}
        className="object-contain shrink-0"
      />
      {showText && (
        <div className="leading-tight">
          <div
            className={`text-[16px] font-extrabold tracking-tight ${
              lightText ? "text-white" : "text-[#111318]"
            }`}
          >
            Kiwi <span className="text-[#7CB338]">Auto</span>
          </div>
          <div
            className={`text-[10px] font-semibold uppercase tracking-wider ${
              lightText ? "text-slate-400" : "text-slate-500"
            }`}
          >
            Automobile Software
          </div>
        </div>
      )}
    </div>
  );
}
