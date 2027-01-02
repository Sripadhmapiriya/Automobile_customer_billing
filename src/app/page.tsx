"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Home,
  Lock,
  Plus,
  Receipt,
  Wrench,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Package,
  Wallet,
  CalendarClock,
  TrendingUp,
  Download,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MotokraftLoader } from "@/components/MotokraftLoader";
import { MotorcycleAnimatedSvg } from "@/components/BikeIcons";
import { formatINR } from "@/lib/format";

interface DashboardData {
  role: "owner" | "staff";
  today: {
    sales: number;
    billsCount: number;
    avgBill: number;
    cash: number;
    upi: number;
    card: number;
    expenses: number | null;
    closed: boolean;
  };
  pendingDues: {
    total: number;
    count: number;
  };
  jobs: {
    waiting: number;
    in_progress: number;
    ready: number;
    delivered_today: number;
  };
  lowStockParts: {
    id: number;
    name: string;
    category: string;
    stock_qty: number;
    low_stock_threshold: number;
  }[];
  dueServiceCount: number;
  topParts: { name: string; qty: number; amount: number }[];
  chart: { label: string; total: number }[];
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [range, setRange] = useState<"days" | "weeks" | "months">("days");
  const [nowText, setNowText] = useState("");
  const [closeOpen, setCloseOpen] = useState(false);
  const [closeNotes, setCloseNotes] = useState("");
  const [closingBusy, setClosingBusy] = useState(false);

  const loadDashboard = (r = range) => {
    fetch(`/api/dashboard?range=${r}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((d) => {
        if (d) setData(d);
      });
  };

  useEffect(() => {
    loadDashboard(range);
    const updateClock = () => {
      const now = new Date();
      setNowText(
        now.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) +
          " Â· " +
          now.toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric",
          })
      );
    };
    updateClock();
    const timer = setInterval(updateClock, 30000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [range]);

  const handleCloseDay = async () => {
    setClosingBusy(true);
    const res = await fetch("/api/day-close", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ notes: closeNotes }),
    });
    setClosingBusy(false);
    if (res.ok) {
      setCloseOpen(false);
      setCloseNotes("");
      loadDashboard(range);
    }
  };

  const maxChart = Math.max(1000, ...(data?.chart.map((c) => c.total) || [0]));
  const totalPay =
    (data?.today.cash || 0) + (data?.today.upi || 0) + (data?.today.card || 0) || 1;

  return (
    <AppShell>
      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#7CB338]/12 text-[#7CB338] flex items-center justify-center">
            <Home className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-2xl md:text-[28px] font-bold tracking-tight text-[#111318]">
              Today in <span className="text-[#7CB338]">the shop</span>
            </h1>
          </div>
          <div className="hidden sm:block ml-2 text-[#111318]/80">
            <MotorcycleAnimatedSvg className="w-16 h-9" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-600 bg-white px-3.5 py-2 rounded-full border border-slate-200">
            <span className="w-2 h-2 rounded-full bg-[#7CB338]" />
            <span>{nowText || "Live"}</span>
          </div>

          <a
            href="/api/reports/export?type=bills"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white border border-slate-200 text-[#111318] hover:bg-slate-50 transition"
          >
            <Download className="w-3.5 h-3.5" />
            Sales Report
          </a>

          {data?.role === "owner" && (
            <button
              data-tour="dash-close-day"
              onClick={() => setCloseOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-white border border-slate-300 text-[#111318] hover:bg-slate-50 transition"
            >
              <Lock className="w-3.5 h-3.5" />
              {data?.today.closed ? "Day Closed âœ“" : "Close the day"}
            </button>
          )}

          <Link
            data-tour="dash-new-bill"
            href="/billing"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold bg-[#7CB338] hover:bg-[#689A2C] text-white shadow-sm shadow-[#7CB338]/25 transition"
          >
            New bill
            <Plus className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Main Dashboard Content or Skeleton */}
      {!data ? (
        <div className="space-y-5">
          <div className="bg-white rounded-3xl border border-slate-200/70 py-10">
            <MotokraftLoader label="Loading shop metrics..." />
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-8 h-72 rounded-3xl bg-white border border-slate-200/70 animate-pulse" />
            <div className="lg:col-span-4 h-72 rounded-3xl bg-slate-900/90 animate-pulse" />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="h-44 rounded-3xl bg-white border border-slate-200/70 animate-pulse" />
            <div className="h-44 rounded-3xl bg-white border border-slate-200/70 animate-pulse" />
            <div className="h-44 rounded-3xl bg-white border border-slate-200/70 animate-pulse" />
          </div>
        </div>
      ) : (
      <>
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5 mb-5">
        {/* Hero Coral Card */}
        <div className="col-span-2 md:col-span-1 bg-[#7CB338] text-white rounded-2xl p-4 shadow-md shadow-[#7CB338]/20 flex flex-col justify-between min-h-[120px] animate-stagger stagger-1 card-hover btn-shimmer">
          <div className="flex items-center gap-2 text-xs font-medium text-white/90">
            <span className="w-6 h-6 rounded-lg bg-white/20 flex items-center justify-center font-bold">
              â‚¹
            </span>
            Today&apos;s sales
          </div>
          <div className="text-2xl md:text-[26px] font-bold tracking-tight mt-2">
            {formatINR(data?.today.sales)}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/70 flex flex-col justify-between min-h-[120px] animate-stagger stagger-2 card-hover">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="w-7 h-7 rounded-xl bg-[#7CB338]/10 text-[#7CB338] flex items-center justify-center">
              <Receipt className="w-3.5 h-3.5" />
            </span>
            Bills
          </div>
          <div className="text-2xl font-bold text-[#111318]">
            {data?.today.billsCount ?? 0}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/70 flex flex-col justify-between min-h-[120px] animate-stagger stagger-3 card-hover">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="w-7 h-7 rounded-xl bg-[#7CB338]/10 text-[#7CB338] flex items-center justify-center">
              <TrendingUp className="w-3.5 h-3.5" />
            </span>
            Average bill
          </div>
          <div className="text-2xl font-bold text-[#111318]">
            {formatINR(data?.today.avgBill)}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/70 flex flex-col justify-between min-h-[120px] animate-stagger stagger-4 card-hover">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="w-7 h-7 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <Clock className="w-3.5 h-3.5" />
            </span>
            In Workshop
          </div>
          <div className="text-2xl font-bold text-[#111318]">
            {(data?.jobs.waiting || 0) + (data?.jobs.in_progress || 0)}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/70 flex flex-col justify-between min-h-[120px] animate-stagger stagger-5 card-hover">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="w-7 h-7 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </span>
            Ready Bikes
          </div>
          <div className="text-2xl font-bold text-emerald-600">
            {data?.jobs.ready ?? 0}
          </div>
        </div>

        <div className="bg-white rounded-2xl p-4 border border-slate-200/70 flex flex-col justify-between min-h-[120px] animate-stagger stagger-6 card-hover">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <span className="w-7 h-7 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-3.5 h-3.5" />
            </span>
            Low Stock
          </div>
          <div className="text-2xl font-bold text-rose-600">
            {data?.lowStockParts.length ?? 0}
          </div>
        </div>
      </div>

      {/* Main 2-Column Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-5">
        {/* Chart Card */}
        <div className="lg:col-span-8 bg-white rounded-3xl p-5 md:p-6 border border-slate-200/70 animate-stagger stagger-2 card-hover">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
            <div>
              <h2 className="text-base font-bold text-[#111318]">
                Sales overview
              </h2>
              <p className="text-xs text-slate-500">
                Revenue trend across job cards &amp; counter bills
              </p>
            </div>
            <div className="inline-flex bg-[#F4F5F9] p-1 rounded-full">
              {(["days", "weeks", "months"] as const).map((r) => (
                <button
                  key={r}
                  onClick={() => setRange(r)}
                  className={`px-3.5 py-1 rounded-full text-xs font-semibold capitalize transition ${
                    range === r
                      ? "bg-[#0F1115] text-white"
                      : "text-slate-600 hover:text-[#111318]"
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          <div key={`${range}-${data?.chart.length || 0}`} className="h-52 flex items-end gap-2 md:gap-3 pt-4">
            {(data?.chart || []).map((bar, idx) => {
              const pct = Math.max(4, Math.round((bar.total / maxChart) * 100));
              const isToday = bar.label === "Today";
              return (
                <div
                  key={idx}
                  className="flex-1 flex flex-col items-center gap-2 group h-full justify-end"
                >
                  <div className="text-[10px] font-semibold text-slate-600 opacity-0 group-hover:opacity-100 transition whitespace-nowrap">
                    {formatINR(bar.total)}
                  </div>
                  <div className="w-full max-w-[32px] bg-slate-100 rounded-t-xl flex items-end h-36 overflow-hidden">
                    <div
                      className={`w-full rounded-t-xl transition-all duration-300 animate-bar-grow ${
                        isToday
                          ? "bg-[#7CB338]"
                          : bar.total > 0
                          ? "bg-slate-300 group-hover:bg-[#7CB338]/70"
                          : "bg-slate-200"
                      }`}
                      style={{
                        height: `${bar.total > 0 ? pct : 4}%`,
                        animationDelay: `${idx * 35}ms`,
                      }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-medium ${
                      isToday ? "text-[#7CB338] font-bold" : "text-slate-500"
                    }`}
                  >
                    {bar.label}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Dark Obsidian "Waiting for you" Panel */}
        <div
          data-tour="dash-waiting"
          className="lg:col-span-4 bg-[#111318] text-white rounded-3xl p-5 md:p-6 flex flex-col justify-between shadow-lg animate-stagger stagger-3 card-hover"
        >
          <div>
            <h2 className="text-lg font-bold mb-4">Waiting for you</h2>

            <div className="space-y-3">
              <div className="flex items-center justify-between bg-white/6 rounded-2xl px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
                    <Package className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold">
                      {data?.lowStockParts.length || 0} parts low in stock
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Restock from supplier
                    </div>
                  </div>
                </div>
                <Link
                  href="/inventory"
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
                >
                  Order
                </Link>
              </div>

              <div className="flex items-center justify-between bg-white/6 rounded-2xl px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                    <Wrench className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold">
                      {data?.jobs.ready || 0} bikes ready for delivery
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Notify or generate bill
                    </div>
                  </div>
                </div>
                <Link
                  href="/job-cards"
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
                >
                  Open
                </Link>
              </div>

              <div className="flex items-center justify-between bg-white/6 rounded-2xl px-3.5 py-3">
                <div className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-xl bg-[#7CB338]/20 text-[#95C951] flex items-center justify-center">
                    <CalendarClock className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-xs font-semibold">
                      {data?.dueServiceCount || 0} services due soon
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Send WhatsApp reminder
                    </div>
                  </div>
                </div>
                <Link
                  href="/customers"
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold transition"
                >
                  Remind
                </Link>
              </div>
            </div>
          </div>

          {/* 4 Quick Action Buttons */}
          <div className="grid grid-cols-2 gap-2.5 mt-5 pt-4 border-t border-white/10">
            <Link
              href="/billing"
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/8 hover:bg-[#7CB338] text-xs font-semibold transition"
            >
              <Receipt className="w-4 h-4 text-[#95C951]" />
              New bill
            </Link>
            <Link
              href="/job-cards"
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/8 hover:bg-[#7CB338] text-xs font-semibold transition"
            >
              <Wrench className="w-4 h-4 text-[#95C951]" />
              New job card
            </Link>
            <Link
              href="/inventory"
              className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/8 hover:bg-[#7CB338] text-xs font-semibold transition"
            >
              <Package className="w-4 h-4 text-[#95C951]" />
              Stock-in
            </Link>
            {data?.role === "owner" ? (
              <Link
                href="/expenses"
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/8 hover:bg-[#7CB338] text-xs font-semibold transition"
              >
                <Wallet className="w-4 h-4 text-[#95C951]" />
                Add expense
              </Link>
            ) : (
              <Link
                href="/customers"
                className="flex items-center gap-2 px-3 py-2.5 rounded-xl bg-white/8 hover:bg-[#7CB338] text-xs font-semibold transition"
              >
                <Wallet className="w-4 h-4 text-[#95C951]" />
                Collect due
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Bottom 3-Column Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {/* How they paid today */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/70 animate-stagger stagger-4 card-hover">
          <h3 className="text-sm font-bold text-[#111318] mb-4">
            How they paid today
          </h3>
          <div className="space-y-3.5">
            {[
              { label: "Cash", value: data?.today.cash || 0, color: "bg-emerald-500" },
              { label: "UPI / GPay", value: data?.today.upi || 0, color: "bg-[#7CB338]" },
              { label: "Card", value: data?.today.card || 0, color: "bg-[#0F1115]" },
            ].map((p) => (
              <div key={p.label}>
                <div className="flex justify-between text-xs font-semibold mb-1">
                  <span className="text-slate-600">{p.label}</span>
                  <span className="text-[#111318]">{formatINR(p.value)}</span>
                </div>
                <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full animate-fill-x ${p.color}`}
                    style={{ width: `${Math.round((p.value / totalPay) * 100)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Owner: Cash Drawer & Expenses | Staff: Pending Dues */}
        {data?.role === "owner" ? (
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 flex flex-col justify-between animate-stagger stagger-5 card-hover">
            <div>
              <h3 className="text-sm font-bold text-[#111318] mb-3">
                Cash drawer &amp; expenses
              </h3>
              <div className="space-y-2 text-xs">
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Cash Collected</span>
                  <span className="font-semibold text-[#111318]">
                    {formatINR(data?.today.cash)}
                  </span>
                </div>
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500">Today&apos;s Petty Expenses</span>
                  <span className="font-semibold text-rose-600">
                    - {formatINR(data?.today.expenses)}
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500">
                Net Cash in Drawer
              </span>
              <span className="text-xl font-bold text-[#111318]">
                {formatINR((data?.today.cash || 0) - (data?.today.expenses || 0))}
              </span>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-3xl p-5 border border-slate-200/70 flex flex-col justify-between animate-stagger stagger-5 card-hover">
            <div>
              <h3 className="text-sm font-bold text-[#111318] mb-3">
                Pending Customer Dues
              </h3>
              <p className="text-xs text-slate-500">
                {data?.pendingDues.count || 0} bills have pending part-payment or Pay Later balances.
              </p>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
              <span className="text-xl font-bold text-[#7CB338]">
                {formatINR(data?.pendingDues.total || 0)}
              </span>
              <Link
                href="/customers"
                className="px-3.5 py-2 rounded-xl bg-[#0F1115] text-white text-xs font-semibold"
              >
                Collect Due
              </Link>
            </div>
          </div>
        )}

        {/* Top used parts */}
        <div className="bg-white rounded-3xl p-5 border border-slate-200/70 animate-stagger stagger-6 card-hover">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold text-[#111318]">
              Top used in 7 days
            </h3>
            <Link
              href="/inventory"
              className="text-xs font-semibold text-[#7CB338] hover:underline"
            >
              Stock report
            </Link>
          </div>
          {data?.topParts && data.topParts.length > 0 ? (
            <div className="space-y-2.5">
              {data.topParts.map((part, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between text-xs py-1.5 border-b border-slate-100 last:border-none"
                >
                  <div className="font-medium text-slate-700 truncate pr-2">
                    {part.name}
                  </div>
                  <div className="shrink-0 text-right">
                    <span className="font-bold text-[#111318]">{part.qty}x</span>{" "}
                    <span className="text-slate-400">({formatINR(part.amount)})</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-6 text-center">
              No billed parts yet in the last 7 days.
            </p>
          )}
        </div>
      </div>
      </>
      )}

      {/* Close the Day Modal */}
      {closeOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#111318]">Close the Day</h3>
            <p className="text-xs text-slate-500 mt-1">
              Verify today&apos;s cash, UPI, card, and petty cash expenses before closing.
            </p>

            <div className="mt-4 bg-[#F4F5F9] rounded-2xl p-4 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-600">Cash Sales</span>
                <span className="font-bold">{formatINR(data?.today.cash)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">UPI Sales</span>
                <span className="font-bold">{formatINR(data?.today.upi)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-600">Card Sales</span>
                <span className="font-bold">{formatINR(data?.today.card)}</span>
              </div>
              <div className="flex justify-between text-rose-600">
                <span>Expenses</span>
                <span className="font-bold">- {formatINR(data?.today.expenses)}</span>
              </div>
              <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#111318]">
                <span>Net Cash in Drawer</span>
                <span>
                  {formatINR((data?.today.cash || 0) - (data?.today.expenses || 0))}
                </span>
              </div>
            </div>

            <textarea
              value={closeNotes}
              onChange={(e) => setCloseNotes(e.target.value)}
              placeholder="Optional closing notes (e.g. cash handed over to owner)"
              rows={2}
              className="mt-4 w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-xs focus:outline-none focus:border-[#7CB338]"
            />

            <div className="mt-5 flex justify-end gap-2">
              <button
                onClick={() => setCloseOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-100"
              >
                Cancel
              </button>
              <button
                onClick={handleCloseDay}
                disabled={closingBusy}
                className="px-5 py-2 rounded-xl text-xs font-semibold bg-[#7CB338] text-white hover:bg-[#689A2C]"
              >
                {closingBusy ? "Closing..." : "Confirm Close Day"}
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
