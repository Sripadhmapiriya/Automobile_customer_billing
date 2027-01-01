"use client";

import React, { useEffect, useState } from "react";
import { Plus, Wallet, Lock, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { formatINR } from "@/lib/format";

interface Expense {
  id: number;
  title: string;
  category: string;
  amount: number;
  notes: string;
  expense_date: string;
  created_by: string;
}

interface DayClosing {
  id: number;
  closing_date: string;
  cash_total: number;
  upi_total: number;
  card_total: number;
  expenses_total: number;
  net_cash: number;
  bills_count: number;
  closed_by: string;
}

export default function ExpensesPage() {
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [closings, setClosings] = useState<DayClosing[]>([]);
  const [openAdd, setOpenAdd] = useState(false);
  const [form, setForm] = useState({
    title: "",
    category: "Petty Cash",
    amount: "",
    notes: "",
  });

  const load = () => {
    fetch("/api/expenses")
      .then((r) => r.json())
      .then((d) => setExpenses(d.expenses || []));
    fetch("/api/day-close")
      .then((r) => r.json())
      .then((d) => setClosings(d.closings || []));
  };

  useEffect(() => {
    load();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/expenses", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    if (res.ok) {
      setOpenAdd(false);
      setForm({ title: "", category: "Petty Cash", amount: "", notes: "" });
      load();
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#141824]">
            Expenses &amp; <span className="text-[#FF4D15]">Day Close</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track daily shop petty cash (tea, tools, mechanic advance) and view end-of-day cash closings.
          </p>
        </div>

        <button
          onClick={() => setOpenAdd(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#FF4D15] hover:bg-[#E6410E] text-white"
        >
          <Plus className="w-4 h-4" />
          Add Expense
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Expenses List */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-5 border border-slate-200/80">
          <div className="flex items-center gap-2 mb-4">
            <Wallet className="w-4 h-4 text-[#FF4D15]" />
            <h2 className="text-sm font-bold text-[#141824]">
              Daily Petty Cash &amp; Expenses
            </h2>
          </div>
          <div className="divide-y divide-slate-100 text-xs">
            {expenses.map((ex) => (
              <div
                key={ex.id}
                className="py-3 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-semibold text-[#141824]">{ex.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {ex.category} ·{" "}
                    {new Date(ex.expense_date).toLocaleDateString("en-IN")} · by{" "}
                    {ex.created_by}
                  </div>
                </div>
                <div className="font-bold text-rose-600">
                  - {formatINR(ex.amount)}
                </div>
              </div>
            ))}
            {expenses.length === 0 && (
              <p className="text-slate-400 py-6 text-center">
                No expenses logged yet.
              </p>
            )}
          </div>
        </div>

        {/* Day Closings History */}
        <div className="lg:col-span-5 bg-[#141824] text-white rounded-3xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Lock className="w-4 h-4 text-[#FF4D15]" />
            <h2 className="text-sm font-bold">Day Closing History</h2>
          </div>
          <div className="space-y-3 text-xs">
            {closings.map((cl) => (
              <div key={cl.id} className="bg-white/8 rounded-2xl p-3.5 space-y-1">
                <div className="flex justify-between font-bold">
                  <span>
                    {new Date(cl.closing_date).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </span>
                  <span className="text-[#FF7A50]">
                    Net Cash: {formatINR(cl.net_cash)}
                  </span>
                </div>
                <div className="text-[11px] text-slate-400 flex flex-wrap gap-3">
                  <span>Cash: {formatINR(cl.cash_total)}</span>
                  <span>UPI: {formatINR(cl.upi_total)}</span>
                  <span>Card: {formatINR(cl.card_total)}</span>
                  <span>Exp: {formatINR(cl.expenses_total)}</span>
                </div>
              </div>
            ))}
            {closings.length === 0 && (
              <p className="text-slate-400 py-6 text-center">
                Use &quot;Close the day&quot; on Dashboard to record daily closings.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Add Expense Modal */}
      {openAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#141824]">
                Log Shop Expense
              </h3>
              <button
                onClick={() => setOpenAdd(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAdd} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Expense Title *
                </label>
                <input
                  required
                  placeholder="e.g. Tea & Snacks, Mechanic Advance"
                  value={form.title}
                  onChange={(e) => setForm({ ...form, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <option>Petty Cash</option>
                    <option>Shop Supplies</option>
                    <option>Mechanic Advance</option>
                    <option>Electricity / Rent</option>
                    <option>Tools</option>
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Amount (₹) *
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={form.amount}
                    onChange={(e) =>
                      setForm({ ...form, amount: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setOpenAdd(false)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-semibold bg-[#FF4D15] text-white"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
