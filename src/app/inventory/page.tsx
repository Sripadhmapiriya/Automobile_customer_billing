"use client";

import React, { useEffect, useState } from "react";
import { Plus, Search, PackagePlus, AlertTriangle, Edit2, Trash2, Upload, Download, X } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Toast, ToastState } from "@/components/Toast";
import { formatINR } from "@/lib/format";

interface Part {
  id: number;
  sku: string;
  name: string;
  category: string;
  buy_price: number;
  sell_price: number;
  gst_rate: number;
  stock_qty: number;
  low_stock_threshold: number;
  is_service: boolean;
}

interface Purchase {
  id: number;
  part_name: string;
  sku: string;
  supplier_name: string;
  qty: number;
  unit_cost: number;
  created_at: string;
}

export default function InventoryPage() {
  const [parts, setParts] = useState<Part[]>([]);
  const [purchases, setPurchases] = useState<Purchase[]>([]);
  const [q, setQ] = useState("");
  const [openAdd, setOpenAdd] = useState(false);
  const [openImport, setOpenImport] = useState(false);
  const [importResult, setImportResult] = useState<{ imported: number; skipped: number; errors: string[] } | null>(null);
  const [importing, setImporting] = useState(false);
  const [editPart, setEditPart] = useState<Part | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Part | null>(null);
  const [stockInPart, setStockInPart] = useState<Part | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [userRole, setUserRole] = useState<"owner" | "staff">("staff");
  const [loadingParts, setLoadingParts] = useState(true);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [page, setPage] = useState(1);

  const showToast = (message: string) => {
    setToast({ type: "success", message });
    setTimeout(() => setToast(null), 3500);
  };

  const [newForm, setNewForm] = useState({
    sku: "",
    name: "",
    category: "Engine Oil",
    buy_price: "",
    sell_price: "",
    gst_rate: "18",
    stock_qty: "10",
    low_stock_threshold: "5",
    is_service: false,
  });

  const [stockForm, setStockForm] = useState({
    qty: "10",
    supplier_name: "",
    unit_cost: "",
    notes: "",
  });

  const load = (queryText = q) => {
    setLoadingParts(true);
    fetch(`/api/parts?q=${encodeURIComponent(queryText)}`)
      .then((r) => r.json())
      .then((d) => {
        setParts(d.parts || []);
        setPurchases(d.purchases || []);
        setLoadingParts(false);
      });
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.role) setUserRole(d.user.role);
      });
  }, []);

  useEffect(() => {
    load(q);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const handleAddPart = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    if (
      Number(newForm.buy_price || 0) < 0 ||
      Number(newForm.sell_price || 0) < 0 ||
      Number(newForm.stock_qty || 0) < 0 ||
      Number(newForm.low_stock_threshold || 0) < 0
    ) {
      setErrorMsg("Prices, stock, and alert threshold cannot be negative.");
      return;
    }
    const res = await fetch("/api/parts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to add part");
      return;
    }
    setOpenAdd(false);
    showToast(`Added part ${data.part?.sku || newForm.sku.toUpperCase()}`);
    setNewForm({
      sku: "",
      name: "",
      category: "Engine Oil",
      buy_price: "",
      sell_price: "",
      gst_rate: "18",
      stock_qty: "10",
      low_stock_threshold: "5",
      is_service: false,
    });
    load(q);
  };

  const handleEditPart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPart) return;
    setErrorMsg("");
    if (
      Number(editPart.buy_price) < 0 ||
      Number(editPart.sell_price) < 0 ||
      Number(editPart.stock_qty) < 0 ||
      Number(editPart.low_stock_threshold) < 0
    ) {
      setErrorMsg("Prices, stock, and alert threshold cannot be negative.");
      return;
    }
    const res = await fetch("/api/parts", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editPart),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Failed to update part");
      return;
    }
    setEditPart(null);
    showToast(`Updated part ${editPart.sku}`);
    load(q);
  };

  const downloadSamplePartsCsv = () => {
    const sample = [
      "sku,name,category,buy_price,sell_price,gst_rate,stock_qty,low_stock_threshold,is_service",
      "OIL-10W40-SM,Motul 7100 10W40 Synthetic (1L),Engine Oil,580,750,18,12,4,false",
      "BRK-DISC-R,Rear Disc Brake Pad,Brakes,190,320,28,8,3,false",
      "SRV-CHAIN-CLN,Chain Clean & Lube Service,Labour,0,180,18,999,0,true",
    ].join("\r\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "motokraft-sample-spare-parts.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportPartsCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    const csvText = await file.text();
    const res = await fetch("/api/parts/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText }),
    });
    const data = await res.json();
    setImporting(false);
    if (!res.ok) {
      setImportResult({ imported: 0, skipped: 0, errors: [data.error || "Import failed"] });
      return;
    }
    setImportResult(data);
    showToast(`Imported ${data.imported} spare parts`);
    load(q);
  };

  const handleDeletePart = async () => {
    if (!deleteTarget) return;
    const res = await fetch(`/api/parts?id=${deleteTarget.id}`, { method: "DELETE" });
    setDeleteTarget(null);
    if (res.ok) {
      showToast(`Deleted part ${deleteTarget.sku}`);
      load(q);
    }
  };

  const handleStockIn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockInPart) return;
    const res = await fetch("/api/parts", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        part_id: stockInPart.id,
        ...stockForm,
      }),
    });
    if (res.ok) {
      setStockInPart(null);
      showToast(`Stock-In added (+${stockForm.qty})`);
      setStockForm({ qty: "10", supplier_name: "", unit_cost: "", notes: "" });
      load(q);
    }
  };

  return (
    <AppShell>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-[#141824]">
            Spare Parts &amp; <span className="text-[#FF4D15]">Stock-In</span>
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Item-wise GST rates, live stock quantities, low-stock alerts, and supplier restocking.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/api/reports/export?type=parts"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white border border-slate-200 text-[#141824] hover:bg-slate-50"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </a>
          <button
            onClick={() => {
              setImportResult(null);
              setOpenImport(true);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#131722] text-white hover:bg-slate-800"
          >
            <Upload className="w-3.5 h-3.5 text-[#FF7A50]" />
            Import CSV
          </button>
          <button
            data-tour="inv-add-btn"
            onClick={() => setOpenAdd(true)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#FF4D15] hover:bg-[#E6410E] text-white"
          >
            <Plus className="w-4 h-4" />
            Add Part / Labour
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm mb-5">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search part name, SKU, category..."
          className="w-full pl-9 pr-4 py-2.5 rounded-2xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#FF4D15]"
        />
      </div>

      {/* Parts Table */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80 mb-6">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-100 text-slate-400 uppercase text-[11px]">
                <th className="py-2.5 pr-3">SKU</th>
                <th className="py-2.5 pr-3">Part / Service Name</th>
                <th className="py-2.5 pr-3">Category</th>
                <th className="py-2.5 pr-3">Buy</th>
                <th className="py-2.5 pr-3">Sell</th>
                <th className="py-2.5 pr-3">GST %</th>
                <th className="py-2.5 pr-3">Stock</th>
                <th className="py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loadingParts ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    Loading spare parts...
                  </td>
                </tr>
              ) : parts.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    No spare parts found.
                  </td>
                </tr>
              ) : parts.slice((page - 1) * 12, page * 12).map((p) => {
                const isLow = !p.is_service && p.stock_qty <= p.low_stock_threshold;
                return (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-3 pr-3 font-mono text-[11px] text-slate-500">
                      {p.sku}
                    </td>
                    <td className="py-3 pr-3 font-semibold text-[#141824]">
                      {p.name}
                    </td>
                    <td className="py-3 pr-3 text-slate-500">{p.category}</td>
                    <td className="py-3 pr-3 text-slate-500">
                      {p.is_service ? "—" : formatINR(p.buy_price)}
                    </td>
                    <td className="py-3 pr-3 font-bold text-[#141824]">
                      {formatINR(p.sell_price)}
                    </td>
                    <td className="py-3 pr-3">
                      <span className="px-2 py-0.5 rounded-full bg-slate-100 font-semibold">
                        {p.gst_rate}%
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      {p.is_service ? (
                        <span className="text-slate-400">Service</span>
                      ) : (
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full font-bold ${
                            isLow
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {isLow && <AlertTriangle className="w-3 h-3" />}
                          {p.stock_qty}
                        </span>
                      )}
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {!p.is_service && (
                          <button
                            data-tour="inv-stockin-btn"
                            onClick={() => {
                              setStockInPart(p);
                              setStockForm({
                                qty: "10",
                                supplier_name: "",
                                unit_cost: String(p.buy_price),
                                notes: "",
                              });
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#131722] text-white text-[11px] font-semibold hover:bg-slate-800"
                          >
                            <PackagePlus className="w-3 h-3 text-[#FF7A50]" />
                            Stock-In
                          </button>
                        )}
                        <button
                          onClick={() => {
                            setErrorMsg("");
                            setEditPart(p);
                          }}
                          className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                          title="Edit"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {userRole === "owner" && (
                          <button
                            onClick={() => setDeleteTarget(p)}
                            className="p-1.5 rounded-lg hover:bg-rose-50 text-rose-600"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {parts.length > 12 && (
          <div className="flex items-center justify-between mt-4 text-xs">
            <span className="text-slate-500">
              Page {page} of {Math.ceil(parts.length / 12)}
            </span>
            <div className="flex gap-2">
              <button
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 disabled:opacity-40"
              >
                Prev
              </button>
              <button
                disabled={page >= Math.ceil(parts.length / 12)}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 rounded-xl bg-slate-100 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Recent Stock-In Purchases */}
      <div className="bg-white rounded-3xl p-5 border border-slate-200/80">
        <h2 className="text-sm font-bold text-[#141824] mb-3">
          Recent Stock-In Purchases
        </h2>
        {loadingParts ? (
          <p className="text-xs text-slate-400">Loading stock-in history...</p>
        ) : purchases.length > 0 ? (
          <div className="space-y-2 text-xs">
            {purchases.map((pu) => (
              <div
                key={pu.id}
                className="flex items-center justify-between py-2 border-b border-slate-100 last:border-none"
              >
                <div>
                  <span className="font-semibold text-[#141824]">
                    +{pu.qty} {pu.part_name}
                  </span>{" "}
                  <span className="text-slate-400">
                    from {pu.supplier_name || "Supplier"}
                  </span>
                </div>
                <div className="text-slate-500">
                  {formatINR(pu.unit_cost)}/unit ·{" "}
                  {new Date(pu.created_at).toLocaleDateString("en-IN")}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            No supplier purchase entries recorded yet.
          </p>
        )}
      </div>

      {/* Add Part Modal */}
      {openAdd && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#141824]">
                Add Spare Part / Service
              </h3>
              <button
                onClick={() => setOpenAdd(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleAddPart} className="space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    SKU Code *
                  </label>
                  <input
                    required
                    placeholder="e.g. OIL-10W40"
                    value={newForm.sku}
                    onChange={(e) =>
                      setNewForm({ ...newForm, sku: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Category
                  </label>
                  <select
                    value={newForm.category}
                    onChange={(e) =>
                      setNewForm({ ...newForm, category: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <option>Engine Oil</option>
                    <option>Brakes</option>
                    <option>Chain &amp; Kit</option>
                    <option>Filters</option>
                    <option>Electrical</option>
                    <option>Tyres &amp; Tubes</option>
                    <option>Labour</option>
                    <option>General</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Part / Service Name *
                </label>
                <input
                  required
                  value={newForm.name}
                  onChange={(e) =>
                    setNewForm({ ...newForm, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Buy ₹
                  </label>
                  <input
                    type="number"
                    value={newForm.buy_price}
                    onChange={(e) =>
                      setNewForm({ ...newForm, buy_price: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Sell ₹ *
                  </label>
                  <input
                    type="number"
                    required
                    value={newForm.sell_price}
                    onChange={(e) =>
                      setNewForm({ ...newForm, sell_price: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    GST %
                  </label>
                  <select
                    value={newForm.gst_rate}
                    onChange={(e) =>
                      setNewForm({ ...newForm, gst_rate: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={newForm.is_service}
                  onChange={(e) =>
                    setNewForm({ ...newForm, is_service: e.target.checked })
                  }
                  className="accent-[#FF4D15]"
                />
                <span className="font-semibold text-slate-700">
                  This is a Labour / Service charge (no stock tracking)
                </span>
              </label>

              {!newForm.is_service && (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      Opening Stock
                    </label>
                    <input
                      type="number"
                      value={newForm.stock_qty}
                      onChange={(e) =>
                        setNewForm({ ...newForm, stock_qty: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      Low Stock Alert At
                    </label>
                    <input
                      type="number"
                      value={newForm.low_stock_threshold}
                      onChange={(e) =>
                        setNewForm({
                          ...newForm,
                          low_stock_threshold: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
              )}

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
                  className="px-5 py-2 rounded-xl font-semibold bg-[#FF4D15] text-white"
                >
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Part Modal */}
      {editPart && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="text-base font-bold text-[#141824]">Edit Part</h3>
              <button
                onClick={() => setEditPart(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditPart} className="space-y-3 text-xs overflow-y-auto pr-1">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Part / Service Name *
                </label>
                <input
                  required
                  value={editPart.name}
                  onChange={(e) => setEditPart({ ...editPart, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Buy Price (₹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={editPart.buy_price}
                    onChange={(e) =>
                      setEditPart({ ...editPart, buy_price: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Sell Price (₹) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    required
                    value={editPart.sell_price}
                    onChange={(e) =>
                      setEditPart({ ...editPart, sell_price: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    GST %
                  </label>
                  <select
                    value={String(Number(editPart.gst_rate))}
                    onChange={(e) =>
                      setEditPart({ ...editPart, gst_rate: Number(e.target.value) })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <option value="0">0%</option>
                    <option value="5">5%</option>
                    <option value="12">12%</option>
                    <option value="18">18%</option>
                    <option value="28">28%</option>
                  </select>
                </div>
              </div>
              {!editPart.is_service && (
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      Current Stock Qty
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editPart.stock_qty}
                      onChange={(e) =>
                        setEditPart({ ...editPart, stock_qty: Number(e.target.value) })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      Low Stock Alert At
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={editPart.low_stock_threshold}
                      onChange={(e) =>
                        setEditPart({
                          ...editPart,
                          low_stock_threshold: Number(e.target.value),
                        })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
              )}
              {errorMsg && <p className="text-rose-600 font-semibold">{errorMsg}</p>}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditPart(null)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-semibold bg-[#FF4D15] text-white"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Stock-In Modal */}
      {stockInPart && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-2 shrink-0">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#141824]">Stock-In</h3>
                <p className="text-[11px] text-slate-500">{stockInPart.name}</p>
              </div>
              <button
                onClick={() => setStockInPart(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleStockIn} className="flex flex-col min-h-0 flex-1">
              <div className="space-y-2.5 text-xs overflow-y-auto pr-1 flex-1">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      Qty Received *
                    </label>
                    <input
                      type="number"
                      min="1"
                      required
                      value={stockForm.qty}
                      onChange={(e) =>
                        setStockForm({ ...stockForm, qty: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                  <div>
                    <label className="font-semibold text-slate-600 block mb-1">
                      Unit Cost (₹)
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={stockForm.unit_cost}
                      onChange={(e) =>
                        setStockForm({ ...stockForm, unit_cost: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl border border-slate-200"
                    />
                  </div>
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Supplier / Dealer Name
                  </label>
                  <input
                    placeholder="e.g. Sri Auto Spares"
                    value={stockForm.supplier_name}
                    onChange={(e) =>
                      setStockForm({ ...stockForm, supplier_name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="pt-3 mt-2 border-t border-slate-100 flex justify-end gap-2 shrink-0 text-xs">
                <button
                  type="button"
                  onClick={() => setStockInPart(null)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-semibold bg-[#FF4D15] text-white"
                >
                  Add Stock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Bulk Import Parts Modal */}
      {openImport && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="text-base font-bold text-[#141824]">
                Bulk Upload Spare Parts (CSV)
              </h3>
              <button
                onClick={() => setOpenImport(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs overflow-y-auto pr-1">
              <p className="text-slate-600">
                Upload a CSV file with your spare parts list. Existing SKUs will be updated; new SKUs will be added automatically.
              </p>
              <div className="bg-[#F8F9FC] rounded-2xl p-3.5 border border-slate-200 space-y-2">
                <div className="font-bold text-[#141824]">Expected CSV Columns:</div>
                <code className="block text-[10px] text-slate-600 break-all">
                  sku, name, category, buy_price, sell_price, gst_rate, stock_qty, low_stock_threshold, is_service
                </code>
                <button
                  type="button"
                  onClick={downloadSamplePartsCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#131722] text-white font-semibold hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5 text-[#FF7A50]" />
                  Download Sample CSV Format
                </button>
              </div>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#FF4D15] rounded-2xl p-5 cursor-pointer transition">
                <Upload className="w-6 h-6 text-[#FF4D15] mb-1.5" />
                <span className="font-semibold text-[#141824]">
                  {importing ? "Uploading & importing..." : "Click to select .CSV file"}
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={importing}
                  onChange={handleImportPartsCsv}
                  className="hidden"
                />
              </label>
              {importResult && (
                <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-1">
                  <div className="font-bold text-emerald-700">
                    Imported: {importResult.imported} · Skipped: {importResult.skipped}
                  </div>
                  {importResult.errors.slice(0, 5).map((err, idx) => (
                    <div key={idx} className="text-rose-600 text-[11px]">
                      {err}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Spare Part?"
        message={`Delete "${deleteTarget?.name || ""}" (${deleteTarget?.sku || ""}) from inventory?`}
        confirmLabel="Delete Part"
        danger
        onConfirm={handleDeletePart}
        onCancel={() => setDeleteTarget(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
