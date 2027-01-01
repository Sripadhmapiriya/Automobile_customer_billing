"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, ShieldCheck, UserCheck } from "lucide-react";
import { MotokraftLogo } from "@/components/MotokraftLogo";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const doLogin = async (e?: React.FormEvent, overrideEmail?: string, overridePassword?: string) => {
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

  const quickFill = (role: "owner" | "staff") => {
    const em = role === "owner" ? "owner@motokraft.in" : "staff@motokraft.in";
    const pw = role === "owner" ? "owner123" : "staff123";
    setEmail(em);
    setPassword(pw);
    doLogin(undefined, em, pw);
  };

  return (
    <div className="min-h-screen bg-[#F4F5F9] flex items-center justify-center p-4">
      <div className="w-full max-w-4xl grid md:grid-cols-2 bg-white rounded-3xl shadow-xl border border-slate-200 overflow-hidden animate-page-enter">
        {/* Left Dark Brand Panel */}
        <div className="bg-[#131722] text-white p-8 md:p-10 flex flex-col justify-between">
          <div>
            <MotokraftLogo size={42} lightText />
            <h1 className="text-2xl md:text-3xl font-bold mt-8 leading-snug">
              Smart Job Cards &amp;{" "}
              <span className="text-[#FF4D15]">Fast GST Billing</span> for your
              Bike Workshop.
            </h1>
            <p className="text-slate-400 text-sm mt-3 leading-relaxed">
              Manage job cards, mechanic spare parts tracking, stock alerts,
              WhatsApp updates, and daily cash closing — on desktop &amp; mobile.
            </p>
          </div>

          <div className="mt-8 pt-6 border-t border-white/10 space-y-2.5 text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FF4D15]" />
              Item-wise GST (5%, 12%, 18%, 28%) + Non-GST Mode
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FF4D15]" />
              A4 / A5 Invoice &amp; 80mm Thermal Receipt Print
            </div>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-[#FF4D15]" />
              Built-in Interactive Tour Guide
            </div>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="p-8 md:p-10 flex flex-col justify-center">
          <h2 className="text-xl font-bold text-[#141824]">Sign in to Motokraft</h2>
          <p className="text-sm text-slate-500 mt-1">
            Enter your credentials or use 1-click demo access below.
          </p>

          <form onSubmit={(e) => doLogin(e)} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Email Address
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="owner@motokraft.in"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF4D15]/30 focus:border-[#FF4D15]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                Password
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#FF4D15]/30 focus:border-[#FF4D15]"
              />
            </div>

            {error && (
              <div className="text-xs font-medium text-red-600 bg-red-50 border border-red-200 rounded-xl px-3.5 py-2.5">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-3 rounded-xl bg-[#FF4D15] hover:bg-[#E6410E] text-white text-sm font-semibold shadow-md shadow-[#FF4D15]/20 transition disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign In"}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          {/* 1-Click Demo Buttons */}
          <div className="mt-6 pt-5 border-t border-slate-100">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-2.5">
              Quick Demo Access
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => quickFill("owner")}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 hover:border-[#FF4D15] hover:bg-[#FF4D15]/5 text-xs font-semibold text-slate-700 transition"
              >
                <ShieldCheck className="w-4 h-4 text-[#FF4D15]" />
                Owner Login
              </button>
              <button
                type="button"
                onClick={() => quickFill("staff")}
                className="flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl border border-slate-200 hover:border-[#FF4D15] hover:bg-[#FF4D15]/5 text-xs font-semibold text-slate-700 transition"
              >
                <UserCheck className="w-4 h-4 text-[#131722]" />
                Billing Staff
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
