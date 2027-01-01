"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Search,
  Printer,
  Trash2,
  Plus,
  Minus,
  PauseCircle,
  Wrench,
  MessageCircle,
  Clock,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { buildWhatsAppUrl, formatINR } from "@/lib/format";

interface Part {
  id: number;
  sku: string;
  name: string;
  category: string;
  sell_price: number;
  gst_rate: number;
  stock_qty: number;
  is_service: boolean;
}

interface CartItem {
  part_id: number | null;
  item_name: string;
  qty: number;
  unit_price: number;
  gst_rate: number;
  mechanic_id?: number | null;
  mechanic_name?: string;
  from_job_card?: boolean;
}

interface HeldBill {
  id: number;
  bill_no: string;
  customer_name: string;
  customer_phone: string;
  vehicle_no: string;
  vehicle_model: string;
  grand_total: number;
  items: CartItem[];
}

interface JobCardOption {
  id: number;
  job_no: string;
  customer_name: string;
  customer_phone: string;
  vehicle_no: string;
  vehicle_model: string;
  status: string;
  parts: {
    part_id: number | null;
    part_name: string;
    qty: number;
    unit_price: number;
    gst_rate: number;
    mechanic_id: number | null;
    mechanic_name: string;
  }[];
}

const CATEGORIES = [
  "All",
  "Engine Oil",
  "Brakes",
  "Chain & Kit",
  "Filters",
  "Electrical",
  "Tyres & Tubes",
  "Labour",
];

function BillingContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const partSearchRef = useRef<HTMLInputElement>(null);
  const custInputRef = useRef<HTMLInputElement>(null);

  const [parts, setParts] = useState<Part[]>([]);
  const [heldBills, setHeldBills] = useState<HeldBill[]>([]);
  const [openJobs, setOpenJobs] = useState<JobCardOption[]>([]);
  const [partQuery, setPartQuery] = useState("");
  const [activeCat, setActiveCat] = useState("All");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [jobCardId, setJobCardId] = useState<number | null>(null);
  const [heldBillId, setHeldBillId] = useState<number | null>(null);

  const [customerName, setCustomerName] = useState("Walk-in Customer");
  const [customerPhone, setCustomerPhone] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");

  const [isGst, setIsGst] = useState(true);
  const [discount, setDiscount] = useState("0");
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "card">("cash");
  const [sendWhatsApp, setSendWhatsApp] = useState(false);

  const [showHeldModal, setShowHeldModal] = useState(false);
  const [showJobModal, setShowJobModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const loadInitial = () => {
    fetch("/api/parts")
      .then((r) => r.json())
      .then((d) => setParts(d.parts || []));
    fetch("/api/bills?status=held")
      .then((r) => r.json())
      .then((d) => setHeldBills(d.bills || []));
    fetch("/api/job-cards?status=all")
      .then((r) => r.json())
      .then((d) =>
        setOpenJobs(
          (d.jobs || []).filter((j: JobCardOption) => j.status !== "delivered")
        )
      );
  };

  useEffect(() => {
    loadInitial();
  }, []);

  // Load Job Card if ?jobCardId= is present
  useEffect(() => {
    const jcId = searchParams.get("jobCardId");
    if (!jcId || openJobs.length === 0) return;
    const found = openJobs.find((j) => String(j.id) === jcId);
    if (found) {
      importJobCard(found);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, openJobs]);

  // Keyboard shortcuts F2, F3, F8, F9
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "F2") {
        e.preventDefault();
        partSearchRef.current?.focus();
      } else if (e.key === "F3") {
        e.preventDefault();
        custInputRef.current?.focus();
      } else if (e.key === "F8") {
        e.preventDefault();
        handleSave("held", false);
      } else if (e.key === "F9") {
        e.preventDefault();
        handleSave("paid", true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cart, customerName, customerPhone, vehicleNo, isGst, discount, paymentMode, sendWhatsApp]);

  const importJobCard = (jc: JobCardOption) => {
    setJobCardId(jc.id);
    setCustomerName(jc.customer_name);
    setCustomerPhone(jc.customer_phone);
    setVehicleNo(jc.vehicle_no);
    setVehicleModel(jc.vehicle_model || "");
    setCart(
      (jc.parts || []).map((p) => ({
        part_id: p.part_id,
        item_name: p.part_name,
        qty: Number(p.qty),
        unit_price: Number(p.unit_price),
        gst_rate: Number(p.gst_rate),
        mechanic_id: p.mechanic_id,
        mechanic_name: p.mechanic_name,
        from_job_card: true,
      }))
    );
    setShowJobModal(false);
  };

  const addPartToCart = (part: Part) => {
    setCart((prev) => {
      const idx = prev.findIndex(
        (i) => i.part_id === part.id && !i.from_job_card
      );
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = { ...copy[idx], qty: copy[idx].qty + 1 };
        return copy;
      }
      return [
        ...prev,
        {
          part_id: part.id,
          item_name: part.name,
          qty: 1,
          unit_price: Number(part.sell_price),
          gst_rate: Number(part.gst_rate),
        },
      ];
    });
  };

  const updateQty = (idx: number, delta: number) => {
    setCart((prev) =>
      prev
        .map((item, i) =>
          i === idx ? { ...item, qty: Math.max(0, item.qty + delta) } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const filteredParts = parts.filter((p) => {
    const matchCat = activeCat === "All" || p.category === activeCat;
    const q = partQuery.trim().toLowerCase();
    const matchQ =
      !q ||
      p.name.toLowerCase().includes(q) ||
      p.sku.toLowerCase().includes(q);
    return matchCat && matchQ;
  });

  const subtotal = cart.reduce((s, i) => s + i.qty * i.unit_price, 0);
  const gstTotal = isGst
    ? cart.reduce((s, i) => s + (i.qty * i.unit_price * i.gst_rate) / 100, 0)
    : 0;
  const discNum = Math.max(0, Number(discount || 0));
  const grandTotal = Math.max(0, subtotal + gstTotal - discNum);

  const handleSave = async (status: "paid" | "held", openPrint: boolean) => {
    if (cart.length === 0) {
      setErrorMsg("Add at least one spare part or labour item.");
      return;
    }
    setErrorMsg("");
    setSaving(true);
    try {
      const res = await fetch("/api/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          job_card_id: jobCardId,
          held_bill_id: heldBillId,
          customer_name: customerName,
          customer_phone: customerPhone,
          vehicle_no: vehicleNo,
          vehicle_model: vehicleModel,
          is_gst: isGst,
          discount_amount: discNum,
          payment_mode: paymentMode,
          status,
          whatsapp_sent: sendWhatsApp,
          items: cart,
        }),
      });
      const data = await res.json();
      setSaving(false);
      if (!res.ok) {
        setErrorMsg(data.error || "Could not save bill");
        return;
      }

      if (status === "paid" && sendWhatsApp && customerPhone) {
        const msg = `Thank you for visiting Motokraft! Bill ${data.bill.bill_no} for ${
          vehicleNo || "your bike"
        }: Total ${formatINR(grandTotal)} (${paymentMode.toUpperCase()}). Ride safe!`;
        window.open(buildWhatsAppUrl(customerPhone, msg), "_blank");
      }

      if (status === "paid" && openPrint) {
        router.push(`/bills/${data.bill.id}/print`);
        return;
      }

      // Reset counter for next bill
      setCart([]);
      setJobCardId(null);
      setHeldBillId(null);
      setCustomerName("Walk-in Customer");
      setCustomerPhone("");
      setVehicleNo("");
      setVehicleModel("");
      setDiscount("0");
      loadInitial();
    } catch {
      setSaving(false);
      setErrorMsg("Failed to save bill");
    }
  };

  return (
    <AppShell>
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="px-4 py-1.5 rounded-full bg-[#131722] text-white text-xs font-bold">
            {jobCardId ? `Job Card Bill` : `New Counter Bill`} · {cart.length} items
          </div>
          <button
            data-tour="bill-import"
            onClick={() => setShowJobModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-[#141824] hover:border-[#FF4D15] transition"
          >
            <Wrench className="w-3.5 h-3.5 text-[#FF4D15]" />
            Import Job Card ({openJobs.length})
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => handleSave("held", false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            Hold bill <span className="text-[10px] text-slate-400">F8</span>
          </button>

          <button
            onClick={() => setShowHeldModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <Clock className="w-3.5 h-3.5" />
            Held ({heldBills.length})
          </button>
        </div>
      </div>

      {/* Main Split: Left Items & Cart / Right Dark Checkout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Left 8 Cols */}
        <div className="lg:col-span-8 space-y-4">
          {/* F2 Search Bar */}
          <div
            data-tour="bill-search"
            className="relative bg-white rounded-2xl border-2 border-[#FF4D15] shadow-xs flex items-center px-4 py-2.5"
          >
            <Search className="w-4 h-4 text-[#FF4D15] mr-3 shrink-0" />
            <input
              ref={partSearchRef}
              type="text"
              value={partQuery}
              onChange={(e) => setPartQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && filteredParts.length > 0) {
                  e.preventDefault();
                  addPartToCart(filteredParts[0]);
                  setPartQuery("");
                }
              }}
              placeholder="Search spare part, SKU, or labour (e.g. Engine Oil, Brake Pad)..."
              className="w-full text-sm focus:outline-none text-[#141824]"
            />
            <span className="text-[11px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md ml-2">
              F2
            </span>
          </div>

          {/* Current Bill Items */}
          <div className="bg-white rounded-3xl p-4 md:p-5 border border-slate-200/80 min-h-[200px]">
            {cart.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-bold text-[#141824]">
                  Add the first part or service
                </p>
                <p className="text-xs text-slate-400 mt-1">
                  Search above, pick from Quick Add below, or import a Job Card.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 uppercase text-[11px]">
                      <th className="py-2 pr-3">Item</th>
                      <th className="py-2 pr-3">Qty</th>
                      <th className="py-2 pr-3">Rate</th>
                      <th className="py-2 pr-3">GST</th>
                      <th className="py-2 text-right">Total</th>
                      <th className="py-2 w-8"></th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cart.map((item, idx) => {
                      const base = item.qty * item.unit_price;
                      const gstAmt = isGst ? (base * item.gst_rate) / 100 : 0;
                      return (
                        <tr key={idx}>
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold text-[#141824]">
                              {item.item_name}
                            </div>
                            {item.mechanic_name && (
                              <div className="text-[10px] text-slate-400">
                                Mechanic: {item.mechanic_name}
                              </div>
                            )}
                          </td>
                          <td className="py-2.5 pr-3">
                            <div className="inline-flex items-center gap-1.5 bg-slate-100 rounded-lg px-1.5 py-0.5">
                              <button
                                onClick={() => updateQty(idx, -1)}
                                className="p-0.5 hover:text-[#FF4D15]"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="font-bold w-4 text-center">
                                {item.qty}
                              </span>
                              <button
                                onClick={() => updateQty(idx, 1)}
                                className="p-0.5 hover:text-[#FF4D15]"
                              >
                                <Plus className="w-3 h-3" />
                              </button>
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 font-medium">
                            {formatINR(item.unit_price)}
                          </td>
                          <td className="py-2.5 pr-3 text-slate-500">
                            {isGst ? `${item.gst_rate}%` : "0%"}
                          </td>
                          <td className="py-2.5 text-right font-bold text-[#141824]">
                            {formatINR(base + gstAmt)}
                          </td>
                          <td className="py-2.5 text-right">
                            <button
                              onClick={() => updateQty(idx, -item.qty)}
                              className="p-1 text-slate-400 hover:text-rose-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Quick Add Section */}
          <div>
            <div className="text-xs font-bold text-[#141824] mb-2">
              Quick add
            </div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setActiveCat(cat)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition ${
                    activeCat === cat
                      ? "bg-[#131722] text-white"
                      : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
              {filteredParts.slice(0, 12).map((p) => (
                <button
                  key={p.id}
                  onClick={() => addPartToCart(p)}
                  className="text-left bg-white hover:border-[#FF4D15] border border-slate-200/80 rounded-2xl p-3 transition group card-hover active:scale-[0.97] cursor-pointer"
                >
                  <div className="text-[10px] font-semibold text-slate-400">
                    {p.category} · GST {p.gst_rate}%
                  </div>
                  <div className="text-xs font-bold text-[#141824] mt-0.5 line-clamp-2 group-hover:text-[#FF4D15]">
                    {p.name}
                  </div>
                  <div className="flex items-center justify-between mt-2">
                    <span className="text-xs font-bold text-[#141824]">
                      {formatINR(p.sell_price)}
                    </span>
                    {!p.is_service && (
                      <span
                        className={`text-[10px] font-semibold ${
                          p.stock_qty <= 5 ? "text-rose-600" : "text-slate-400"
                        }`}
                      >
                        {p.stock_qty} left
                      </span>
                    )}
                  </div>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right 4 Cols — Dark Obsidian Checkout Panel */}
        <div
          data-tour="bill-checkout"
          className="lg:col-span-4 bg-[#141824] text-white rounded-3xl p-5 shadow-xl sticky top-4 space-y-4"
        >
          {/* Customer / Vehicle Inputs */}
          <div className="space-y-2.5">
            <div className="relative">
              <input
                ref={custInputRef}
                type="text"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
                placeholder="Customer name (F3)"
                className="w-full bg-white/8 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF4D15]"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
                placeholder="Mobile number"
                className="w-full bg-white/8 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#FF4D15]"
              />
              <input
                type="text"
                value={vehicleNo}
                onChange={(e) => setVehicleNo(e.target.value.toUpperCase())}
                placeholder="Vehicle No"
                className="w-full bg-white/8 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 uppercase focus:outline-none focus:border-[#FF4D15]"
              />
            </div>
          </div>

          {/* GST Toggle & Discount */}
          <div className="flex items-center justify-between py-2 border-y border-white/10 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isGst}
                onChange={(e) => setIsGst(e.target.checked)}
                className="accent-[#FF4D15] w-4 h-4"
              />
              <span className="font-semibold">Include Item-wise GST</span>
            </label>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Disc ₹</span>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
                className="w-16 bg-white/10 rounded-lg px-2 py-1 text-right text-xs font-semibold focus:outline-none"
              />
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-1.5 text-xs">
            <div className="flex justify-between text-slate-400">
              <span>Subtotal</span>
              <span>{formatINR(subtotal)}</span>
            </div>
            {isGst && (
              <div className="flex justify-between text-slate-400">
                <span>Total GST (CGST + SGST)</span>
                <span>{formatINR(gstTotal)}</span>
              </div>
            )}
            {discNum > 0 && (
              <div className="flex justify-between text-emerald-400">
                <span>Discount</span>
                <span>- {formatINR(discNum)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between pt-2">
              <span className="text-xs text-slate-300 font-medium">To pay</span>
              <span className="text-3xl font-bold tracking-tight">
                {formatINR(grandTotal)}
              </span>
            </div>
          </div>

          {/* Payment Mode Pills */}
          <div className="grid grid-cols-3 gap-2">
            {(["cash", "upi", "card"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPaymentMode(mode)}
                className={`py-2 rounded-xl text-xs font-bold uppercase transition ${
                  paymentMode === mode
                    ? "bg-[#FF4D15] text-white"
                    : "bg-white/10 text-slate-300 hover:bg-white/15"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>

          {/* WhatsApp Toggle */}
          <label className="flex items-center justify-between cursor-pointer bg-white/6 rounded-xl px-3.5 py-2.5 text-xs">
            <span className="flex items-center gap-2 font-medium">
              <MessageCircle className="w-4 h-4 text-emerald-400" />
              Send bill on WhatsApp
            </span>
            <input
              type="checkbox"
              checked={sendWhatsApp}
              onChange={(e) => setSendWhatsApp(e.target.checked)}
              className="accent-[#FF4D15] w-4 h-4"
            />
          </label>

          {errorMsg && (
            <div className="text-xs text-rose-300 bg-rose-500/20 px-3 py-2 rounded-xl">
              {errorMsg}
            </div>
          )}

          {/* Save & Print CTA */}
          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("paid", true)}
            className="btn-shimmer w-full py-3.5 rounded-2xl bg-[#FF4D15] hover:bg-[#E6410E] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#FF4D15]/30 transition disabled:opacity-60 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            {saving ? "Saving..." : "Save and print"}
            <span className="text-[11px] bg-white/20 px-2 py-0.5 rounded-md">
              F9
            </span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => handleSave("paid", false)}
            className="w-full text-center text-xs text-slate-400 hover:text-white underline"
          >
            Save without paper
          </button>
        </div>
      </div>

      {/* Import Job Card Modal */}
      {showJobModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-lg w-full p-6 shadow-2xl max-h-[80vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#141824]">
                Import Open Job Card
              </h3>
              <button
                onClick={() => setShowJobModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 overflow-y-auto">
              {openJobs.map((jc) => (
                <button
                  key={jc.id}
                  onClick={() => importJobCard(jc)}
                  className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-[#FF4D15] transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#FF4D15]">
                      {jc.job_no} · {jc.vehicle_no}
                    </span>
                    <span className="text-[11px] font-semibold capitalize bg-slate-100 px-2 py-0.5 rounded-full">
                      {jc.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#141824] mt-1">
                    {jc.customer_name} ({jc.customer_phone})
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {jc.parts?.length || 0} parts/services issued
                  </div>
                </button>
              ))}
              {openJobs.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">
                  No open job cards available.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Held Bills Modal */}
      {showHeldModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#141824]">Held Bills</h3>
              <button
                onClick={() => setShowHeldModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5">
              {heldBills.map((hb) => (
                <button
                  key={hb.id}
                  onClick={() => {
                    setHeldBillId(hb.id);
                    setCustomerName(hb.customer_name);
                    setCustomerPhone(hb.customer_phone);
                    setVehicleNo(hb.vehicle_no);
                    setCart(hb.items || []);
                    setShowHeldModal(false);
                  }}
                  className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-[#FF4D15]"
                >
                  <div className="flex justify-between text-xs font-bold">
                    <span>{hb.customer_name}</span>
                    <span className="text-[#FF4D15]">
                      {formatINR(hb.grand_total)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {hb.vehicle_no || "Walk-in"} · {hb.items?.length || 0} items
                  </div>
                </button>
              ))}
              {heldBills.length === 0 && (
                <p className="text-xs text-slate-400 text-center py-6">
                  No held bills.
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}

export default function BillingPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-500">Loading billing counter...</div>}>
      <BillingContent />
    </Suspense>
  );
}
