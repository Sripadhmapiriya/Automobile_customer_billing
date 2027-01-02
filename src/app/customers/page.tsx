"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  MessageCircle,
  CalendarClock,
  Receipt,
  Wallet,
  Edit2,
  Trash2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Toast, ToastState } from "@/components/Toast";
import { buildWhatsAppUrl, formatINR } from "@/lib/format";
import { isValidPhone, isValidVehicleNo } from "@/lib/validation";

interface Customer {
  id: number;
  name: string;
  phone: string;
  vehicle_no: string;
  vehicle_model: string;
  visits_count: number;
  total_spent: number;
  due_balance: number;
}

interface DueBill {
  id: number;
  bill_no: string;
  customer_name: string;
  customer_phone: string;
  vehicle_no: string;
  grand_total: number;
  paid_amount: number;
  balance_amount: number;
  status: string;
  created_at: string;
}

interface DueReminder {
  id: number;
  job_no: string;
  customer_name: string;
  customer_phone: string;
  vehicle_no: string;
  vehicle_model: string;
  next_service_date: string;
  next_service_km: number;
}

interface BillHistory {
  id: number;
  bill_no: string;
  customer_name: string;
  vehicle_no: string;
  grand_total: number;
  balance_amount: number;
  payment_mode: string;
  status: string;
  created_at: string;
}

export default function CustomersPage() {
  const [q, setQ] = useState("");
  const [searching, setSearching] = useState(true);
  const [custPage, setCustPage] = useState(1);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [dueBills, setDueBills] = useState<DueBill[]>([]);
  const [dueReminders, setDueReminders] = useState<DueReminder[]>([]);
  const [history, setHistory] = useState<BillHistory[]>([]);
  const [userRole, setUserRole] = useState<"owner" | "staff">("staff");

  const [collectTarget, setCollectTarget] = useState<DueBill | null>(null);
  const [collectAmt, setCollectAmt] = useState("");
  const [collectMode, setCollectMode] = useState<"cash" | "upi" | "card">("cash");
  const [collectNotes, setCollectNotes] = useState("");
  const [collecting, setCollecting] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);

  const [editCust, setEditCust] = useState<Customer | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Customer | null>(null);
  const [custError, setCustError] = useState("");

  const reloadData = async (queryText = q, signal?: AbortSignal) => {
    setSearching(true);
    try {
      const r = await fetch(`/api/customers?q=${encodeURIComponent(queryText)}`, { signal });
      const d = await r.json();
      setCustomers(d.customers || []);
      setDueBills(d.dueBills || []);
      setDueReminders(d.dueReminders || []);
      setHistory(d.history || []);
      setSearching(false);
    } catch (err: unknown) {
      if ((err as { name?: string })?.name !== "AbortError") setSearching(false);
    }
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.role) setUserRole(d.user.role);
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    reloadData(q, controller.signal);
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const handleCollect = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collectTarget || collecting) return;
    setCustError("");
    setCollecting(true);
    try {
      const res = await fetch(`/api/bills/${collectTarget.id}/collect`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          amount: Number(Number(collectAmt).toFixed(2)),
          payment_mode: collectMode,
          notes: collectNotes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCustError(data.error || "Failed to collect payment");
        setCollecting(false);
        return;
      }
      const billNo = collectTarget.bill_no;
      await reloadData(q);
      setCollecting(false);
      setCollectTarget(null);
      setCollectAmt("");
      setCollectNotes("");
      setToast({ type: "success", message: `Payment recorded for ${billNo}` });
      setTimeout(() => setToast(null), 3500);
    } catch {
      setCollecting(false);
      setCustError("Network error");
    }
  };

  const handleSaveCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCust) return;
    if (!isValidPhone(editCust.phone)) {
      setCustError("Mobile number must be exactly 10 digits");
      return;
    }
    if (!isValidVehicleNo(editCust.vehicle_no)) {
      setCustError("Invalid vehicle number format");
      return;
    }
    setCustError("");
    const res = await fetch("/api/customers", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editCust),
    });
    if (res.ok) {
      setEditCust(null);
      reloadData(q);
    }
  };

  const handleDeleteCustomer = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/customers?id=${deleteTarget.id}`, { method: "DELETE" });
    setDeleteTarget(null);
    if (res.ok) reloadData(q);
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#111318]">
          Customers, <span className="text-[#7CB338]">Dues &amp; History</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Search any vehicle or mobile number for service history, collect pending dues, and send WhatsApp reminders.
        </p>
      </div>

      {/* Search */}
      <div data-tour="cust-search" className="relative max-w-md mb-6 flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-[#7CB338] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search Vehicle No (TN09...) or Mobile No..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border-2 border-slate-200 focus:border-[#7CB338] text-xs focus:outline-none"
          />
        </div>
        {searching && (
          <span className="text-xs font-semibold text-slate-400">Searching...</span>
        )}
      </div>

      {/* Pending Due Bills */}
      {dueBills.length > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-3xl p-5 mb-6">
          <div className="flex items-center gap-2 mb-3">
            <Wallet className="w-4 h-4 text-[#7CB338]" />
            <h2 className="text-sm font-bold text-[#111318]">
              Pending Due / Part-Payment Bills ({dueBills.length})
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {dueBills.map((db) => (
              <div
                key={db.id}
                className="bg-white rounded-2xl p-3.5 border border-amber-200/80 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="font-bold text-[#111318]">
                    {db.bill_no} Â· {db.customer_name}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    {db.vehicle_no || db.customer_phone} Â· Total{" "}
                    {formatINR(db.grand_total)} Â· Paid{" "}
                    {formatINR(db.paid_amount)}
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-extrabold text-rose-600">
                    Due {formatINR(db.balance_amount)}
                  </div>
                  <button
                    onClick={() => {
                      setCustError("");
                      setCollectTarget(db);
                      setCollectAmt(String(db.balance_amount));
                    }}
                    className="mt-1 px-3 py-1 rounded-xl bg-[#7CB338] text-white text-[11px] font-semibold hover:bg-[#689A2C]"
                  >
                    Collect Payment
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Matching Bill History when searching */}
      {q.trim() && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 mb-6">
          <h2 className="text-sm font-bold text-[#111318] mb-3">
            Past Bills matching &quot;{q}&quot;
          </h2>
          {searching ? (
            <p className="text-xs text-slate-400">Searching bills...</p>
          ) : history.length > 0 ? (
            <div className="space-y-2 text-xs">
              {history.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-none"
                >
                  <div>
                    <span className="font-bold text-[#7CB338]">{b.bill_no}</span>{" "}
                    Â· <span className="font-semibold">{b.vehicle_no}</span> (
                    {b.customer_name})
                    <div className="text-[11px] text-slate-400">
                      {new Date(b.created_at).toLocaleDateString("en-IN")} Â·{" "}
                      {b.payment_mode.toUpperCase()} Â· {b.status.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-[#111318]">
                      {formatINR(b.grand_total)}
                    </span>
                    <Link
                      href={`/bills/${b.id}/print`}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 font-semibold"
                    >
                      <Receipt className="w-3 h-3" />
                      View
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400">No past bills found.</p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Customers Table */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-5 border border-slate-200/80">
          <h2 className="text-sm font-bold text-[#111318] mb-4">
            Registered Vehicles &amp; Customers
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase text-[11px]">
                  <th className="py-2 pr-3">Vehicle No</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Visits</th>
                  <th className="py-2 pr-3 text-right">Billed</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {searching && customers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      Loading customers...
                    </td>
                  </tr>
                ) : customers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-400">
                      No customers found.
                    </td>
                  </tr>
                ) : (
                  customers.slice((custPage - 1) * 12, custPage * 12).map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3">
                      <div className="font-bold text-[#111318]">{c.vehicle_no}</div>
                      <div className="text-[11px] text-slate-400">
                        {c.vehicle_model}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-[11px] text-slate-500">{c.phone}</div>
                    </td>
                    <td className="py-3 pr-3 font-semibold">{c.visits_count}</td>
                    <td className="py-3 pr-3 text-right">
                      <div className="font-bold text-[#111318]">
                        {formatINR(c.total_spent)}
                      </div>
                      {Number(c.due_balance) > 0 && (
                        <div className="text-[10px] font-bold text-rose-600">
                          Due {formatINR(c.due_balance)}
                        </div>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => {
                            setCustError("");
                            setEditCust(c);
                          }}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                          title="Edit Customer"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {userRole === "owner" && (
                          <button
                            onClick={() => setDeleteTarget(c)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                            title="Delete Customer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
                )}
              </tbody>
            </table>
          </div>
          {customers.length > 12 && (
            <div className="flex items-center justify-between mt-4 text-xs">
              <span className="text-slate-500">
                Page {custPage} of {Math.ceil(customers.length / 12)}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={custPage <= 1}
                  onClick={() => setCustPage((p) => p - 1)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  disabled={custPage >= Math.ceil(customers.length / 12)}
                  onClick={() => setCustPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-xl bg-slate-100 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Due for Service Reminders */}
        <div className="lg:col-span-5 bg-[#111318] text-white rounded-3xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock className="w-5 h-5 text-[#7CB338]" />
            <h2 className="text-sm font-bold">Due for Next Service</h2>
          </div>
          <div className="space-y-3">
            {dueReminders.map((d) => {
              const msg = `Hi ${d.customer_name}, your bike (${d.vehicle_no} - ${d.vehicle_model}) is due for periodic service at Motokraft! Book your slot today.`;
              return (
                <div
                  key={d.id}
                  className="bg-white/8 rounded-2xl p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="text-xs font-bold truncate">
                      {d.vehicle_no} Â· {d.customer_name}
                    </div>
                    <div className="text-[11px] text-slate-400 mt-0.5">
                      Due:{" "}
                      {new Date(d.next_service_date).toLocaleDateString("en-IN")}
                      {d.next_service_km ? ` or ${d.next_service_km} km` : ""}
                    </div>
                  </div>
                  <a
                    href={buildWhatsAppUrl(d.customer_phone, msg)}
                    target="_blank"
                    rel="noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 text-white text-[11px] font-semibold"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    Remind
                  </a>
                </div>
              );
            })}
            {dueReminders.length === 0 && (
              <p className="text-xs text-slate-400 py-6 text-center">
                No bikes due in the next 14 days.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Collect Due Payment Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-2 shrink-0">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#111318]">
                  Collect Due Payment
                </h3>
                <p className="text-[11px] text-slate-500">
                  {collectTarget.bill_no} Â· {collectTarget.customer_name} (Bal:{" "}
                  {formatINR(collectTarget.balance_amount)})
                </p>
              </div>
              <button
                onClick={() => setCollectTarget(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCollect} className="flex flex-col min-h-0 flex-1">
              <div className="space-y-2.5 text-xs overflow-y-auto pr-1 flex-1">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Amount Received (â‚¹) *
                  </label>
                    <input
                    type="text"
                    inputMode="decimal"
                    required
                    value={collectAmt}
                    onChange={(e) =>
                      setCollectAmt(
                        e.target.value
                          .replace(/[^0-9.]/g, "")
                          .replace(/(\..*)\./g, "$1")
                      )
                    }
                    onBlur={() => {
                      if (collectAmt !== "") {
                        const n = Number(collectAmt);
                        if (!Number.isNaN(n)) setCollectAmt(n.toFixed(2));
                      }
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div className="grid grid-cols-3 gap-2">
                  {(["cash", "upi", "card"] as const).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setCollectMode(m)}
                      className={`py-2 rounded-xl font-bold uppercase ${
                        collectMode === m
                          ? "bg-[#7CB338] text-white"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <input
                  placeholder="Notes (optional)"
                  value={collectNotes}
                  onChange={(e) => setCollectNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
                {custError && <p className="text-rose-600 font-semibold">{custError}</p>}
              </div>
              <div className="flex justify-end gap-2 pt-3 mt-2 border-t border-slate-100 shrink-0 text-xs">
                <button
                  type="button"
                  onClick={() => setCollectTarget(null)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={collecting}
                  className="px-5 py-2 rounded-xl font-semibold bg-[#7CB338] text-white disabled:opacity-60"
                >
                  {collecting ? "Recording..." : "Record Payment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {editCust && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-base font-bold text-[#111318]">Edit Customer</h3>
              <button
                onClick={() => setEditCust(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveCustomer} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Customer Name *
                </label>
                <input
                  required
                  value={editCust.name}
                  onChange={(e) => setEditCust({ ...editCust, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  10-Digit Mobile *
                </label>
                <input
                  required
                  maxLength={10}
                  value={editCust.phone}
                  onChange={(e) =>
                    setEditCust({
                      ...editCust,
                      phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Vehicle Number *
                </label>
                <input
                  required
                  value={editCust.vehicle_no}
                  onChange={(e) =>
                    setEditCust({
                      ...editCust,
                      vehicle_no: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""),
                    })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Bike Model
                </label>
                <input
                  value={editCust.vehicle_model}
                  onChange={(e) =>
                    setEditCust({ ...editCust, vehicle_model: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              {custError && <p className="text-rose-600 font-semibold">{custError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditCust(null)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-semibold bg-[#7CB338] text-white"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Customer?"
        message={`Delete customer ${deleteTarget?.name || ""} (${deleteTarget?.vehicle_no || ""})?`}
        confirmLabel="Delete"
        danger
        onConfirm={handleDeleteCustomer}
        onCancel={() => setDeleteTarget(null)}
      />
      <Toast toast={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
