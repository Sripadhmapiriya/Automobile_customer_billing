"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ShieldCheck,
  UserCheck,
  Mail,
  Lock,
  Eye,
  EyeOff,
  Zap,
  Wrench,
  Printer,
  MessageCircle,
} from "lucide-react";
import { MotokraftLogo } from "@/components/MotokraftLogo";
import { MotorcycleAnimatedSvg } from "@/components/BikeIcons";

export default function LoginPage() {
  const router = useRouter();
  const [roleTab, setRoleTab] = useState<"owner" | "staff">("owner");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const doLogin = async (
    e?: React.FormEvent,
    overrideEmail?: string,
    overridePassword?: string
  ) => {
    if (e) e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: overrideEmail ?? email,
          password: overridePassword ?? password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Invalid credentials");
        setLoading(false);
        return;
      }
      sessionStorage.setItem("motokraft_user", JSON.stringify(data.user));
      router.replace("/");
    } catch {
      setError("Network error. Please try again.");
      setLoading(false);
    }
  };

  const launchDemo = (role: "owner" | "staff") => {
    setRoleTab(role);
    const em = role === "owner" ? "owner@motokraft.in" : "staff@motokraft.in";
    const pw = role === "owner" ? "owner123" : "staff123";
    setEmail(em);
    setPassword(pw);
    doLogin(undefined, em, pw);
  };

  return (
    <div className="min-h-screen md:h-screen relative overflow-x-hidden md:overflow-hidden bg-[#F5F6FA] text-[#111318] flex flex-col justify-between p-4 md:px-8 md:py-5">
      {/* Soft Light Studio Radial Tints */}
      <div
        className="pointer-events-none absolute -top-32 -left-32 w-[520px] h-[520px] rounded-full opacity-35 blur-[110px] animate-float-slow"
        style={{ background: "radial-gradient(circle, #7CB338 0%, transparent 70%)" }}
      />
      <div
        className="pointer-events-none absolute -bottom-32 -right-24 w-[480px] h-[480px] rounded-full opacity-25 blur-[120px] animate-float-slow"
        style={{
          background: "radial-gradient(circle, #94A3B8 0%, transparent 70%)",
          animationDelay: "2.5s",
        }}
      />

      {/* Light Blueprint Grid */}
      <div
        className="pointer-events-none absolute inset-0 opacity-[0.45]"
        style={{
          backgroundImage:
            "linear-gradient(to right, #E2E8F0 1px, transparent 1px), linear-gradient(to bottom, #E2E8F0 1px, transparent 1px)",
          backgroundSize: "44px 44px",
        }}
      />

      {/* Automobile SVG Backdrop Elements */}
      {/* 1. Top-Left Rotating Spoked Bike Wheel */}
      <svg
        className="pointer-events-none absolute -top-20 -left-20 w-80 h-80 text-slate-900/[0.06] animate-spin"
        style={{ animationDuration: "45s" }}
        viewBox="0 0 120 120"
        fill="none"
      >
        <circle cx="60" cy="60" r="52" stroke="currentColor" strokeWidth="6" />
        <circle cx="60" cy="60" r="38" stroke="currentColor" strokeWidth="2" strokeDasharray="6 6" />
        <circle cx="60" cy="60" r="12" stroke="#7CB338" strokeWidth="4" />
        <path
          d="M60 8 V112 M8 60 H112 M23 23 L97 97 M97 23 L23 97"
          stroke="currentColor"
          strokeWidth="2"
        />
      </svg>

      {/* 2. Top-Right Floating Wrench & Gear SVG */}
      <svg
        className="pointer-events-none absolute top-14 right-8 md:right-16 w-48 h-48 text-slate-900/[0.07] animate-float-slow"
        viewBox="0 0 120 120"
        fill="none"
      >
        <path
          d="M84 22a18 18 0 0 0-22 22L28 78a8 8 0 0 0 11 11l34-34a18 18 0 0 0 22-22l-10 10-8-8 7-13z"
          stroke="currentColor"
          strokeWidth="4"
          strokeLinejoin="round"
        />
        <circle cx="34" cy="84" r="2.5" fill="#7CB338" />
      </svg>

      {/* 3. Bottom-Left Piston / Spark Plug SVG */}
      <svg
        className="pointer-events-none absolute bottom-10 left-8 md:left-16 w-44 h-44 text-slate-900/[0.07] animate-float-slow"
        style={{ animationDelay: "1.5s" }}
        viewBox="0 0 120 120"
        fill="none"
      >
        <rect x="44" y="18" width="32" height="16" rx="4" stroke="currentColor" strokeWidth="3.5" />
        <path d="M40 34 H80 V58 H40 Z" stroke="currentColor" strokeWidth="3.5" />
        <path d="M52 58 V90 M68 58 V90" stroke="currentColor" strokeWidth="3.5" />
        <circle cx="60" cy="96" r="10" stroke="#7CB338" strokeWidth="3.5" />
        <path d="M46 42 H74 M46 50 H74" stroke="#7CB338" strokeWidth="2.5" />
      </svg>

      {/* 4. Bottom-Right Speedometer Dial SVG */}
      <svg
        className="pointer-events-none absolute -bottom-12 -right-12 w-72 h-72 text-slate-900/[0.06]"
        viewBox="0 0 140 140"
        fill="none"
      >
        <path
          d="M25 95 A55 55 0 1 1 115 95"
          stroke="currentColor"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <path
          d="M35 88 A44 44 0 0 1 102 52"
          stroke="#7CB338"
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray="6 6"
        />
        <line x1="70" y1="75" x2="100" y2="45" stroke="#7CB338" strokeWidth="4" strokeLinecap="round" />
        <circle cx="70" cy="75" r="7" fill="currentColor" />
      </svg>

      {/* Top Header */}
      <header className="relative z-10 max-w-5xl w-full mx-auto flex items-center justify-between animate-stagger stagger-1">
        <MotokraftLogo size={38} lightText={false} />
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs text-[11px] font-semibold text-slate-700">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
          Workshop System Online
        </div>
      </header>

      {/* Centerpiece Dark-Glass Cockpit Console on Light Blueprint */}
      <main className="relative z-10 w-full max-w-[440px] mx-auto my-2 animate-page-enter">
        {/* Animated Bike Riding Above Console */}
        <div className="flex flex-col items-center mb-2.5 animate-stagger stagger-1">
          <MotorcycleAnimatedSvg className="w-20 h-11 text-[#0F1115]" />
          <div className="w-44 h-[2px] bg-gradient-to-r from-transparent via-[#7CB338] to-transparent mt-0.5" />
        </div>

        {/* Sleek Dark Console Card */}
        <div className="bg-[#0F1115] text-white rounded-[28px] p-5 md:p-6 shadow-[0_25px_60px_-15px_rgba(19,23,34,0.35)] border border-slate-800">
          <div className="text-center mb-4">
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              Kiwi <span className="text-[#7CB338]">Automobile</span>
            </h1>
            <p className="text-[11px] text-slate-400 mt-0.5">
              Select your role &amp; sign in to start billing
            </p>
          </div>

          {/* Sliding Role Selector */}
          <div className="bg-white/8 border border-white/10 p-1 rounded-2xl grid grid-cols-2 mb-4">
            <button
              type="button"
              onClick={() => setRoleTab("owner")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                roleTab === "owner"
                  ? "bg-[#7CB338] text-white shadow-md shadow-[#7CB338]/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              Owner
            </button>
            <button
              type="button"
              onClick={() => setRoleTab("staff")}
              className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 cursor-pointer ${
                roleTab === "staff"
                  ? "bg-[#7CB338] text-white shadow-md shadow-[#7CB338]/30"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <UserCheck className="w-4 h-4" />
              Billing Staff
            </button>
          </div>

          <form onSubmit={(e) => doLogin(e)} className="space-y-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    roleTab === "owner"
                      ? "owner@motokraft.in"
                      : "staff@motokraft.in"
                  }
                  required
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white/8 border border-white/12 text-sm text-white placeholder:text-slate-500 focus:bg-white/12 focus:outline-none focus:ring-2 focus:ring-[#7CB338]/40 focus:border-[#7CB338] transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type={showPw ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="â€¢â€¢â€¢â€¢â€¢â€¢â€¢â€¢"
                  required
                  className="w-full pl-10 pr-10 py-3 rounded-xl bg-white/8 border border-white/12 text-sm text-white placeholder:text-slate-500 focus:bg-white/12 focus:outline-none focus:ring-2 focus:ring-[#7CB338]/40 focus:border-[#7CB338] transition"
                />
                <button
                  type="button"
                  onClick={() => setShowPw((v) => !v)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showPw ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {error && (
              <div className="text-xs font-medium text-rose-300 bg-rose-500/15 border border-rose-500/30 rounded-xl px-3.5 py-2.5">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn-shimmer w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-gradient-to-r from-[#7CB338] to-[#89BE44] hover:brightness-110 text-white text-sm font-bold shadow-lg shadow-[#7CB338]/30 transition disabled:opacity-60 cursor-pointer"
            >
              {loading ? "Starting Workshop..." : "Sign In to Workshop"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* Quick Demo Launch */}
          <div className="mt-4 pt-4 border-t border-white/10">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-500 text-center mb-2.5">
              Instant Demo Access
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => launchDemo("owner")}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-white text-xs font-semibold transition cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5 text-[#7CB338]" />
                Owner Demo
              </button>
              <button
                type="button"
                onClick={() => launchDemo("staff")}
                className="flex items-center justify-center gap-1.5 py-2.5 px-3 rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 text-white text-xs font-semibold transition cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5 text-[#95C951]" />
                Staff Demo
              </button>
            </div>
          </div>
        </div>
      </main>

      {/* Bottom Telemetry Strip */}
      <footer className="relative z-10 max-w-3xl w-full mx-auto flex flex-wrap items-center justify-center gap-3 text-[11px] text-slate-600 animate-stagger stagger-3">
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs font-medium">
          <Wrench className="w-3.5 h-3.5 text-[#7CB338]" />
          Job Cards &amp; Mechanic Parts
        </span>
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs font-medium">
          <Printer className="w-3.5 h-3.5 text-[#7CB338]" />
          A4 &amp; 80mm Thermal Print
        </span>
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 shadow-xs font-medium">
          <MessageCircle className="w-3.5 h-3.5 text-[#7CB338]" />
          WhatsApp Ready &amp; Bill Share
        </span>
      </footer>
    </div>
  );
}
