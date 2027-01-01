"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Search, MessageCircle, CalendarClock, Receipt } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { buildWhatsAppUrl, formatINR } from "@/lib/format";

interface Customer {
  id: number;
  name: string;
  phone: string;
  vehicle_no: string;
  vehicle_model: string;
  visits_count: number;
  total_spent: number;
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
  payment_mode: string;
  created_at: string;
}

export default function CustomersPage() {
  const [q, setQ] = useState("");
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [dueReminders, setDueReminders] = useState<DueReminder[]>([]);
  const [history, setHistory] = useState<BillHistory[]>([]);

  useEffect(() => {
    fetch(`/api/customers?q=${encodeURIComponent(q)}`)
      .then((r) => r.json())
      .then((d) => {
        setCustomers(d.customers || []);
        setDueReminders(d.dueReminders || []);
        setHistory(d.history || []);
      });
  }, [q]);

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#141824]">
          Customers, <span className="text-[#FF4D15]">History &amp; Due</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Search any vehicle number or mobile number for complete service history and upcoming service reminders.
        </p>
      </div>

      {/* Search */}
      <div data-tour="cust-search" className="relative max-w-md mb-6">
        <Search className="w-4 h-4 text-[#FF4D15] absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search Vehicle No (TN09...) or Mobile No..."
          className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white border-2 border-slate-200 focus:border-[#FF4D15] text-xs focus:outline-none"
        />
      </div>

      {/* Matching Bill History when searching */}
      {q.trim() && (
        <div className="bg-white rounded-3xl p-5 border border-slate-200/80 mb-6">
          <h2 className="text-sm font-bold text-[#141824] mb-3">
            Past Bills matching &quot;{q}&quot;
          </h2>
          {history.length > 0 ? (
            <div className="space-y-2 text-xs">
              {history.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center justify-between py-2 border-b border-slate-100 last:border-none"
                >
                  <div>
                    <span className="font-bold text-[#FF4D15]">{b.bill_no}</span>{" "}
                    · <span className="font-semibold">{b.vehicle_no}</span> (
                    {b.customer_name})
                    <div className="text-[11px] text-slate-400">
                      {new Date(b.created_at).toLocaleDateString("en-IN")} ·{" "}
                      {b.payment_mode.toUpperCase()}
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-[#141824]">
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
          <h2 className="text-sm font-bold text-[#141824] mb-4">
            Registered Vehicles &amp; Customers
          </h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 uppercase text-[11px]">
                  <th className="py-2 pr-3">Vehicle No</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">Visits</th>
                  <th className="py-2 text-right">Total Billed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3">
                      <div className="font-bold text-[#141824]">{c.vehicle_no}</div>
                      <div className="text-[11px] text-slate-400">
                        {c.vehicle_model}
                      </div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold">{c.name}</div>
                      <div className="text-[11px] text-slate-500">{c.phone}</div>
                    </td>
                    <td className="py-3 pr-3 font-semibold">{c.visits_count}</td>
                    <td className="py-3 text-right font-bold text-[#141824]">
                      {formatINR(c.total_spent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Due for Service Reminders */}
        <div className="lg:col-span-5 bg-[#141824] text-white rounded-3xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <CalendarClock className="w-5 h-5 text-[#FF4D15]" />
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
                      {d.vehicle_no} · {d.customer_name}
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
    </AppShell>
  );
}
