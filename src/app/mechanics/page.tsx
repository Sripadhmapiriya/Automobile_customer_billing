"use client";

import React, { useEffect, useState } from "react";
import { Plus, Users, Wrench, Package, Edit2, Trash2, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { formatINR } from "@/lib/format";
import { isValidPhone } from "@/lib/validation";

interface Mechanic {
  id: number;
  name: string;
  phone: string;
  specialty: string;
  active: boolean;
  jobs_count: number;
  parts_issued_count: number;
}

interface PartLog {
  id: number;
  part_name: string;
  qty: number;
  unit_price: number;
  mechanic_id: number | null;
  mechanic_name: string;
  job_no: string;
  vehicle_no: string;
  customer_name: string;
  created_at: string;
}

export default function MechanicsPage() {
  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [partsLog, setPartsLog] = useState<PartLog[]>([]);
  const [filterMech, setFilterMech] = useState("all");
  const [openAdd, setOpenAdd] = useState(false);
  const [editMech, setEditMech] = useState<Mechanic | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Mechanic | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [loadingMech, setLoadingMech] = useState(true);
  const [userRole, setUserRole] = useState<"owner" | "staff">("staff");
  const [form, setForm] = useState({ name: "", phone: "", specialty: "" });

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.role) setUserRole(d.user.role);
      });
  }, []);

  const load = (mechId = filterMech) => {
    setLoadingMech(true);
    fetch(`/api/mechanics?mechanicId=${mechId}`)
      .then((r) => r.json())
      .then((d) => {
        setMechanics(d.mechanics || []);
        setPartsLog(d.partsLog || []);
        setLoadingMech(false);
      });
  };

  useEffect(() => {
    load(filterMech);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterMech]);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (form.phone.trim() && !isValidPhone(form.phone)) {
      setErrorMsg("Phone number must be exactly 10 digits.");
      return;
    }
    const res = await fetch("/api/mechanics", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not add mechanic");
      return;
    }
    setOpenAdd(false);
    setForm({ name: "", phone: "", specialty: "" });
    load(filterMech);
  };

  const handleEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editMech) return;
    setErrorMsg("");
    if (editMech.phone.trim() && !isValidPhone(editMech.phone)) {
      setErrorMsg("Phone number must be exactly 10 digits.");
      return;
    }
    const res = await fetch("/api/mechanics", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editMech),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Could not update mechanic");
      return;
    }
    setEditMech(null);
    load(filterMech);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/mechanics?id=${deleteTarget.id}`, { method: "DELETE" });
    setDeleteTarget(null);
    if (res.ok) load(filterMech);
  };

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#111318]">
            Mechanics &amp; <span className="text-[#7CB338]">Parts Log</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Track which mechanic requested which spare parts â€” without needing a separate mechanic login.
          </p>
        </div>

        <button
          data-tour="mech-add-btn"
          onClick={() => setOpenAdd(true)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#7CB338] hover:bg-[#689A2C] text-white"
        >
          <Plus className="w-4 h-4" />
          Add Mechanic
        </button>
      </div>

      {/* Mechanic Cards */}
      <div
        data-tour="mech-cards"
        className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6"
      >
        {mechanics.map((m) => (
          <div
            key={m.id}
            onClick={() => setFilterMech(String(m.id))}
            className={`cursor-pointer rounded-3xl p-5 border transition ${
              filterMech === String(m.id)
                ? "bg-[#111318] text-white border-[#111318] shadow-lg"
                : "bg-white text-[#111318] border-slate-200/80 hover:border-[#7CB338]"
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[#7CB338]/15 text-[#7CB338] flex items-center justify-center font-bold">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <div className="font-bold text-sm">{m.name}</div>
                  <div
                    className={`text-xs ${
                      filterMech === String(m.id) ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    {m.specialty || "General Service"}
                  </div>
                </div>
              </div>
              <div
                className="flex items-center gap-1"
                onClick={(e) => e.stopPropagation()}
              >
                <button
                  onClick={() => {
                    setErrorMsg("");
                    setEditMech(m);
                  }}
                  className="p-1.5 rounded-lg hover:bg-slate-200/30"
                  title="Edit Mechanic"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                {userRole === "owner" && (
                  <button
                    onClick={() => setDeleteTarget(m)}
                    className="p-1.5 rounded-lg hover:bg-rose-500/20 text-rose-500"
                    title="Delete Mechanic"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-slate-200/20 text-xs">
              <div className="flex items-center gap-1.5">
                <Wrench className="w-3.5 h-3.5 text-[#7CB338]" />
                <span>
                  <strong>{m.jobs_count}</strong> Jobs
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                <Package className="w-3.5 h-3.5 text-[#7CB338]" />
                <span>
                  <strong>{m.parts_issued_count}</strong> Parts Issued
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Parts Issued Log Table */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
          <h2 className="text-base font-bold text-[#111318]">
            Spare Parts Issued by Mechanics
          </h2>
          <select
            value={filterMech}
            onChange={(e) => setFilterMech(e.target.value)}
            className="text-xs font-semibold bg-[#F4F5F9] border border-slate-200 rounded-xl px-3 py-2"
          >
            <option value="all">All Mechanics</option>
            {mechanics.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 uppercase text-[11px]">
                <th className="py-2.5 pr-4">Date</th>
                <th className="py-2.5 pr-4">Mechanic</th>
                <th className="py-2.5 pr-4">Spare Part</th>
                <th className="py-2.5 pr-4">Qty</th>
                <th className="py-2.5 pr-4">Job Card / Bike</th>
                <th className="py-2.5 text-right">Value</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {partsLog.map((log) => (
                <tr key={log.id} className="hover:bg-slate-50">
                  <td className="py-3 pr-4 text-slate-500 whitespace-nowrap">
                    {new Date(log.created_at).toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                    })}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-[#111318]">
                    {log.mechanic_name || "Shop"}
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{log.part_name}</td>
                  <td className="py-3 pr-4 font-semibold">{log.qty}</td>
                  <td className="py-3 pr-4 text-slate-500">
                    {log.job_no} Â· {log.vehicle_no}
                  </td>
                  <td className="py-3 text-right font-bold text-[#111318]">
                    {formatINR(Number(log.unit_price) * Number(log.qty))}
                  </td>
                </tr>
              ))}
              {loadingMech ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    Loading parts log...
                  </td>
                </tr>
              ) : partsLog.length === 0 && (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    No spare parts issued yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Mechanic Modal */}
      {openAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111318]">Add Mechanic</h3>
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
                  Mechanic Name *
                </label>
                <input
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  10-Digit Phone Number
                </label>
                <input
                  value={form.phone}
                  onChange={(e) => {
                    setErrorMsg("");
                    setForm({ ...form, phone: e.target.value });
                  }}
                  placeholder="e.g. 9840111223"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Specialty
                </label>
                <input
                  placeholder="e.g. Engine & Gearbox"
                  value={form.specialty}
                  onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              {errorMsg && <p className="text-rose-600 font-semibold">{errorMsg}</p>}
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
                  className="px-5 py-2 rounded-xl font-semibold bg-[#7CB338] text-white"
                >
                  Save Mechanic
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Mechanic Modal */}
      {editMech && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111318]">Edit Mechanic</h3>
              <button
                onClick={() => setEditMech(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEdit} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Mechanic Name *
                </label>
                <input
                  required
                  value={editMech.name}
                  onChange={(e) => setEditMech({ ...editMech, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  10-Digit Phone
                </label>
                <input
                  value={editMech.phone}
                  onChange={(e) => {
                    setErrorMsg("");
                    setEditMech({ ...editMech, phone: e.target.value });
                  }}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Specialty
                </label>
                <input
                  value={editMech.specialty}
                  onChange={(e) =>
                    setEditMech({ ...editMech, specialty: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              {errorMsg && <p className="text-rose-600 font-semibold">{errorMsg}</p>}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditMech(null)}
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
        title="Delete Mechanic?"
        message={`Delete mechanic "${deleteTarget?.name || ""}" from the workshop list?`}
        confirmLabel="Delete Mechanic"
        danger
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </AppShell>
  );
}
