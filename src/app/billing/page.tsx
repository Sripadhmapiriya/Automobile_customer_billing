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
  History,
  Ban,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { Toast, ToastState } from "@/components/Toast";
import { buildWhatsAppUrl, formatINR } from "@/lib/format";
import { isValidPhone, isValidVehicleNo } from "@/lib/validation";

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
  is_gst: boolean;
  discount_amount: number;
  payment_mode: "cash" | "upi" | "card";
  grand_total: number;
  items: CartItem[];
}

interface RecentBill {
  id: number;
  bill_no: string;
  customer_name: string;
  vehicle_no: string;
  grand_total: number;
  paid_amount: number;
  balance_amount: number;
  status: string;
  payment_mode: string;
  created_at: string;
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
  const [recentBills, setRecentBills] = useState<RecentBill[]>([]);
  const [openJobs, setOpenJobs] = useState<JobCardOption[]>([]);
  const [partQuery, setPartQuery] = useState("");
  const [activeCat, setActiveCat] = useState("All");
  const [userRole, setUserRole] = useState<"owner" | "staff">("staff");

  const [cart, setCart] = useState<CartItem[]>([]);
  const [jobCardId, setJobCardId] = useState<number | null>(null);
  const [heldBillId, setHeldBillId] = useState<number | null>(null);

  const [customerName, setCustomerName] = useState("Walk-in Customer");
  const [customerPhone, setCustomerPhone] = useState("");
  const [vehicleNo, setVehicleNo] = useState("");
  const [vehicleModel, setVehicleModel] = useState("");

  const [isGst, setIsGst] = useState(true);
  const [discount, setDiscount] = useState("0");
  const [amountReceived, setAmountReceived] = useState<string>("");
  const [customPaidEdited, setCustomPaidEdited] = useState(false);
  const [paymentMode, setPaymentMode] = useState<"cash" | "upi" | "card">("cash");
  const [sendWhatsApp, setSendWhatsApp] = useState(false);

  const [showHeldModal, setShowHeldModal] = useState(false);
  const [showJobModal, setShowJobModal] = useState(false);
  const [showHistoryModal, setShowHistoryModal] = useState(false);
  const [confirmHoldOpen, setConfirmHoldOpen] = useState(false);
  const [voidTarget, setVoidTarget] = useState<RecentBill | null>(null);
  const [voidReason, setVoidReason] = useState("");
  const [voiding, setVoiding] = useState(false);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);
  const [loadingParts, setLoadingParts] = useState(true);
  const [partPage, setPartPage] = useState(1);
  const jcParam = searchParams.get("jobCardId");
  const [prefilling, setPrefilling] = useState(Boolean(jcParam));

  const loadInitial = () => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.user?.role) setUserRole(d.user.role);
      });
    fetch("/api/parts")
      .then((r) => r.json())
      .then((d) => {
        setParts(d.parts || []);
        setLoadingParts(false);
      });
    fetch("/api/bills?status=held")
      .then((r) => r.json())
      .then((d) => setHeldBills(d.bills || []));
    fetch("/api/bills?status=all")
      .then((r) => r.json())
      .then((d) => setRecentBills(d.bills || []));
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

  useEffect(() => {
    const jcId = searchParams.get("jobCardId");
    if (!jcId) {
      setPrefilling(false);
      return;
    }
    if (openJobs.length === 0) return;
    const found = openJobs.find((j) => String(j.id) === jcId);
    if (found) {
      importJobCard(found);
    }
    setPrefilling(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, openJobs]);

  const subtotal = Number(
    cart.reduce((s, i) => s + i.qty * i.unit_price, 0).toFixed(2)
  );
  const gstTotal = isGst
    ? Number(
        cart
          .reduce((s, i) => s + (i.qty * i.unit_price * i.gst_rate) / 100, 0)
          .toFixed(2)
      )
    : 0;
  const discNum = Number(Number(discount || 0).toFixed(2));
  const grandTotal = Math.max(
    0,
    Number((subtotal + gstTotal - Math.max(0, discNum)).toFixed(2))
  );
  const paidNum = customPaidEdited
    ? Number(Number(amountReceived || 0).toFixed(2))
    : grandTotal;
  const balanceDue = Math.max(0, Number((grandTotal - paidNum).toFixed(2)));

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
  }, [
    cart,
    customerName,
    customerPhone,
    vehicleNo,
    isGst,
    discount,
    amountReceived,
    customPaidEdited,
    paymentMode,
    sendWhatsApp,
  ]);

  const importJobCard = (jc: JobCardOption) => {
    setJobCardId(jc.id);
    setCustomerName(jc.customer_name);
    setCustomerPhone(jc.customer_phone);
    setVehicleNo(jc.vehicle_no);
    setVehicleModel(jc.vehicle_model || "");
    setCustomPaidEdited(false);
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
    setErrorMsg("");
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
  const totalPartPages = Math.max(1, Math.ceil(filteredParts.length / 12));
  const pagedParts = filteredParts.slice((partPage - 1) * 12, partPage * 12);

  const restoreHeldBill = async (hb: HeldBill) => {
    setErrorMsg("");
    setHeldBillId(null);
    setCustomerName(hb.customer_name || "Walk-in Customer");
    setCustomerPhone(hb.customer_phone || "");
    setVehicleNo(hb.vehicle_no || "");
    setVehicleModel(hb.vehicle_model || "");
    setIsGst(hb.is_gst !== undefined ? Boolean(hb.is_gst) : true);
    setDiscount(String(Number(hb.discount_amount || 0)));
    setPaymentMode(hb.payment_mode || "cash");
    setCustomPaidEdited(false);
    setCart(hb.items || []);
    setShowHeldModal(false);

    // Immediately remove held record so Held(N) drops and cannot be duplicate-restored
    await fetch(`/api/bills?heldId=${hb.id}`, { method: "DELETE" });
    setHeldBills((prev) => prev.filter((item) => item.id !== hb.id));
  };

  const handleSave = async (status: "paid" | "held", openPrint: boolean, skipConfirm = false) => {
    if (cart.length === 0) {
      setErrorMsg("Add at least one spare part or labour item.");
      return;
    }

    if (status === "held" && !skipConfirm) {
      setConfirmHoldOpen(true);
      return;
    }

    if (status !== "held") {
      if (customerPhone.trim() && !isValidPhone(customerPhone)) {
        setErrorMsg("Mobile number must be exactly 10 digits.");
        return;
      }
      if (vehicleNo.trim() && !isValidVehicleNo(vehicleNo)) {
        setErrorMsg("Enter a valid vehicle number (e.g. TN09CD4521).");
        return;
      }
      if (discNum < 0 || discNum > subtotal + gstTotal) {
        setErrorMsg("Discount must be between â‚¹0 and the bill total.");
        return;
      }
      if (paidNum < 0 || paidNum > grandTotal) {
        setErrorMsg("Amount received must be between â‚¹0 and Grand Total.");
        return;
      }
      if (balanceDue > 0 && !isValidPhone(customerPhone)) {
        setErrorMsg(
          "Valid 10-digit customer mobile number is required for Due / Part-Payment bills."
        );
        return;
      }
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
          paid_amount: status === "held" ? 0 : paidNum,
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

      if (status !== "held" && sendWhatsApp && customerPhone) {
        const msg = `Thank you for visiting Motokraft! Bill ${data.bill.bill_no} for ${
          vehicleNo || "your bike"
        }: Total ${formatINR(grandTotal)}, Paid ${formatINR(paidNum)}${
          balanceDue > 0 ? `, Balance Due ${formatINR(balanceDue)}` : ""
        }. Ride safe!`;
        window.open(buildWhatsAppUrl(customerPhone, msg), "_blank");
      }

      if (status === "held") {
        setHeldBills((prev) => [
          {
            ...data.bill,
            items: cart,
          },
          ...prev,
        ]);
      } else {
        setParts((prev) =>
          prev.map((p) => {
            const sold = cart
              .filter((c) => c.part_id === p.id && !c.from_job_card)
              .reduce((sum, c) => sum + c.qty, 0);
            return sold > 0 && !p.is_service
              ? { ...p, stock_qty: Math.max(0, p.stock_qty - sold) }
              : p;
          })
        );
      }

      if (status !== "held" && openPrint) {
        router.push(`/bills/${data.bill.id}/print`);
        return;
      }

      setToast({
        type: "success",
        message:
          status === "held"
            ? `Bill held (${cart.length} items)`
            : `Saved Bill ${data.bill.bill_no} (${formatINR(grandTotal)})`,
      });
      setTimeout(() => setToast(null), 4000);

      setCart([]);
      setJobCardId(null);
      setHeldBillId(null);
      setCustomerName("Walk-in Customer");
      setCustomerPhone("");
      setVehicleNo("");
      setVehicleModel("");
      setDiscount("0");
      setAmountReceived("");
      setCustomPaidEdited(false);
      loadInitial();
    } catch {
      setSaving(false);
      setErrorMsg("Failed to save bill");
    }
  };

  const handleVoidBill = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!voidTarget || voiding) return;
    setVoiding(true);
    try {
      const res = await fetch(`/api/bills/${voidTarget.id}/void`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: voidReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not void bill");
        setVoiding(false);
        return;
      }
      const [partsRes, billsRes] = await Promise.all([
        fetch("/api/parts").then((r) => r.json()),
        fetch("/api/bills?status=all").then((r) => r.json()),
      ]);
      setParts(partsRes.parts || []);
      setRecentBills(billsRes.bills || []);
      const voidedNo = voidTarget.bill_no;
      setVoidTarget(null);
      setVoidReason("");
      setVoiding(false);
      setToast({ type: "success", message: `Voided Bill ${voidedNo}` });
      setTimeout(() => setToast(null), 3500);
    } catch {
      setVoiding(false);
      setErrorMsg("Failed to void bill");
    }
  };

  return (
    <AppShell>
      {/* Top Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="px-4 py-1.5 rounded-full bg-[#0F1115] text-white text-xs font-bold">
            {jobCardId ? `Job Card Bill` : `New Counter Bill`} Â· {cart.length} items
          </div>
          <button
            data-tour="bill-import"
            onClick={() => setShowJobModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-[#111318] hover:border-[#7CB338] transition cursor-pointer"
          >
            <Wrench className="w-3.5 h-3.5 text-[#7CB338]" />
            Import Job Card ({openJobs.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => handleSave("held", false)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            Hold bill <span className="text-[10px] text-slate-400">F8</span>
          </button>

          <button
            onClick={() => setShowHeldModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Clock className="w-3.5 h-3.5" />
            Held ({heldBills.length})
          </button>

          <button
            onClick={() => setShowHistoryModal(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <History className="w-3.5 h-3.5" />
            Recent Bills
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
            className="relative bg-white rounded-2xl border-2 border-[#7CB338] shadow-xs flex items-center px-4 py-2.5"
          >
            <Search className="w-4 h-4 text-[#7CB338] mr-3 shrink-0" />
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
              className="w-full text-sm focus:outline-none text-[#111318]"
            />
            <span className="text-[11px] font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded-md ml-2">
              F2
            </span>
          </div>

          {/* Current Bill Items */}
          <div className="bg-white rounded-3xl p-4 md:p-5 border border-slate-200/80 min-h-[190px]">
            {cart.length === 0 ? (
              <div className="py-10 text-center">
                <p className="text-sm font-bold text-[#111318]">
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
                            <div className="font-semibold text-[#111318]">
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
                                className="p-0.5 hover:text-[#7CB338]"
                              >
                                <Minus className="w-3 h-3" />
                              </button>
                              <span className="font-bold w-4 text-center">
                                {item.qty}
                              </span>
                              <button
                                onClick={() => updateQty(idx, 1)}
                                className="p-0.5 hover:text-[#7CB338]"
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
                          <td className="py-2.5 text-right font-bold text-[#111318]">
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
            <div className="text-xs font-bold text-[#111318] mb-2">Quick add</div>
            <div className="flex flex-wrap gap-1.5 mb-3">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  onClick={() => {
                    setActiveCat(cat);
                    setPartPage(1);
                  }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                    activeCat === cat
                      ? "bg-[#0F1115] text-white"
                      : "bg-white text-slate-600 border border-slate-200 hover:border-slate-300"
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            {loadingParts ? (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="h-24 rounded-2xl bg-slate-200/70 animate-pulse" />
                ))}
              </div>
            ) : pagedParts.length === 0 ? (
              <div className="bg-white rounded-2xl p-6 text-center text-xs text-slate-500 border border-slate-200">
                No parts matching &quot;{partQuery || activeCat}&quot;.
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2.5">
                  {pagedParts.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => addPartToCart(p)}
                      className="text-left bg-white hover:border-[#7CB338] border border-slate-200/80 rounded-2xl p-3 transition group card-hover active:scale-[0.97] cursor-pointer"
                    >
                      <div className="text-[10px] font-semibold text-slate-400">
                        {p.category} Â· GST {p.gst_rate}%
                      </div>
                      <div className="text-xs font-bold text-[#111318] mt-0.5 line-clamp-2 group-hover:text-[#7CB338]">
                        {p.name}
                      </div>
                      <div className="flex items-center justify-between mt-2">
                        <span className="text-xs font-bold text-[#111318]">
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
                {totalPartPages > 1 && (
                  <div className="flex items-center justify-between mt-3 text-xs">
                    <span className="text-slate-500">
                      Page {partPage} of {totalPartPages}
                    </span>
                    <div className="flex gap-1.5">
                      <button
                        disabled={partPage <= 1}
                        onClick={() => setPartPage((p) => p - 1)}
                        className="px-3 py-1 rounded-xl bg-white border border-slate-200 disabled:opacity-40"
                      >
                        Prev
                      </button>
                      <button
                        disabled={partPage >= totalPartPages}
                        onClick={() => setPartPage((p) => p + 1)}
                        className="px-3 py-1 rounded-xl bg-white border border-slate-200 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right 4 Cols â€” Dark Obsidian Checkout Panel */}
        <div
          data-tour="bill-checkout"
          className="lg:col-span-4 bg-[#111318] text-white rounded-3xl p-5 shadow-xl sticky top-4 space-y-3.5"
        >
          {/* Customer / Vehicle Inputs */}
          {prefilling ? (
            <div className="space-y-2 animate-pulse">
              <div className="h-9 rounded-xl bg-white/10" />
              <div className="grid grid-cols-2 gap-2">
                <div className="h-9 rounded-xl bg-white/10" />
                <div className="h-9 rounded-xl bg-white/10" />
              </div>
            </div>
          ) : (
          <div className="space-y-2">
            <input
              ref={custInputRef}
              type="text"
              value={customerName}
              onChange={(e) => {
                setErrorMsg("");
                setCustomerName(e.target.value);
              }}
              placeholder="Customer name (F3)"
              className="w-full bg-white/8 border border-white/10 rounded-xl px-3.5 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#7CB338]"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                maxLength={10}
                value={customerPhone}
                onChange={(e) => {
                  setErrorMsg("");
                  setCustomerPhone(e.target.value.replace(/\D/g, "").slice(0, 10));
                }}
                placeholder="10-digit Mobile"
                className="w-full bg-white/8 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 focus:outline-none focus:border-[#7CB338]"
              />
              <input
                type="text"
                value={vehicleNo}
                onChange={(e) => {
                  setErrorMsg("");
                  setVehicleNo(
                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, "")
                  );
                }}
                placeholder="Vehicle No (TN09...)"
                className="w-full bg-white/8 border border-white/10 rounded-xl px-3 py-2 text-xs text-white placeholder:text-slate-400 uppercase focus:outline-none focus:border-[#7CB338]"
              />
            </div>
          </div>
          )}

          {/* GST Toggle & Discount */}
          <div className="flex items-center justify-between py-2 border-y border-white/10 text-xs">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isGst}
                onChange={(e) => setIsGst(e.target.checked)}
                className="accent-[#7CB338] w-4 h-4"
              />
              <span className="font-semibold">Include Item-wise GST</span>
            </label>

            <div className="flex items-center gap-1.5">
              <span className="text-slate-400">Disc â‚¹</span>
              <input
                type="number"
                min="0"
                value={discount}
                onChange={(e) => {
                  setErrorMsg("");
                  setDiscount(e.target.value);
                }}
                className="w-16 bg-white/10 rounded-lg px-2 py-1 text-right text-xs font-semibold focus:outline-none"
              />
            </div>
          </div>

          {/* Totals */}
          <div className="space-y-1 text-xs">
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
            <div className="flex items-baseline justify-between pt-1.5">
              <span className="text-xs text-slate-300 font-medium">Grand Total</span>
              <span className="text-2xl font-bold tracking-tight">
                {formatINR(grandTotal)}
              </span>
            </div>
          </div>

          {/* Amount Received / Part-Payment / Pay Later */}
          <div className="bg-white/6 rounded-2xl p-3 space-y-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-slate-300 font-semibold">Amount Received</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setCustomPaidEdited(true);
                    setAmountReceived("0");
                  }}
                  className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-white/20 text-[10px] font-semibold"
                >
                  Pay Later
                </button>
                <input
                  type="text"
                  inputMode="decimal"
                  value={
                    customPaidEdited
                      ? amountReceived
                      : grandTotal.toFixed(2)
                  }
                  onChange={(e) => {
                    setErrorMsg("");
                    setCustomPaidEdited(true);
                    const cleaned = e.target.value
                      .replace(/[^0-9.]/g, "")
                      .replace(/(\..*)\./g, "$1");
                    setAmountReceived(cleaned);
                  }}
                  onBlur={() => {
                    if (customPaidEdited && amountReceived !== "") {
                      const n = Number(amountReceived);
                      if (!Number.isNaN(n)) {
                        setAmountReceived(n.toFixed(2));
                      }
                    }
                  }}
                  className="w-24 bg-white/10 rounded-lg px-2 py-1 text-right font-bold focus:outline-none focus:ring-1 focus:ring-[#7CB338]"
                />
              </div>
            </div>
            {balanceDue > 0 && (
              <div className="flex justify-between text-amber-300 font-bold">
                <span>Balance Due</span>
                <span>{formatINR(balanceDue)}</span>
              </div>
            )}
          </div>

          {/* Payment Mode Pills */}
          <div className="grid grid-cols-3 gap-2">
            {(["cash", "upi", "card"] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setPaymentMode(mode)}
                className={`py-2 rounded-xl text-xs font-bold uppercase transition cursor-pointer ${
                  paymentMode === mode
                    ? "bg-[#7CB338] text-white"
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
              className="accent-[#7CB338] w-4 h-4"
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
            className="btn-shimmer w-full py-3.5 rounded-2xl bg-[#7CB338] hover:bg-[#689A2C] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-lg shadow-[#7CB338]/30 transition disabled:opacity-60 cursor-pointer"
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
            className="w-full text-center text-xs text-slate-400 hover:text-white underline cursor-pointer"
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
              <h3 className="text-base font-bold text-[#111318]">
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
                  className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-[#7CB338] transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#7CB338]">
                      {jc.job_no} Â· {jc.vehicle_no}
                    </span>
                    <span className="text-[11px] font-semibold capitalize bg-slate-100 px-2 py-0.5 rounded-full">
                      {jc.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="text-xs font-semibold text-[#111318] mt-1">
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
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="text-base font-bold text-[#111318]">Held Bills</h3>
              <button
                onClick={() => setShowHeldModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 overflow-y-auto pr-1">
              {heldBills.map((hb) => (
                <button
                  key={hb.id}
                  onClick={() => restoreHeldBill(hb)}
                  className="w-full text-left p-3.5 rounded-2xl border border-slate-200 hover:border-[#7CB338]"
                >
                  <div className="flex justify-between text-xs font-bold">
                    <span>{hb.customer_name}</span>
                    <span className="text-[#7CB338]">
                      {formatINR(hb.grand_total)}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {hb.vehicle_no || "Walk-in"} Â· {hb.items?.length || 0} items
                    {Number(hb.discount_amount) > 0
                      ? ` Â· Disc ${formatINR(hb.discount_amount)}`
                      : ""}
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

      {/* Recent Bills & Void Modal */}
      {showHistoryModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-2xl w-full p-6 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-bold text-[#111318]">
                Recent Bills
              </h3>
              <button
                onClick={() => setShowHistoryModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="overflow-y-auto space-y-2 text-xs">
              {recentBills.map((rb) => (
                <div
                  key={rb.id}
                  className="p-3 rounded-2xl border border-slate-200 flex flex-wrap items-center justify-between gap-2"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[#7CB338]">
                        {rb.bill_no}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          rb.status === "void"
                            ? "bg-rose-100 text-rose-700"
                            : rb.status === "paid"
                            ? "bg-emerald-100 text-emerald-700"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {rb.status}
                      </span>
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      {rb.customer_name} {rb.vehicle_no ? `Â· ${rb.vehicle_no}` : ""}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-[#111318]">
                      {formatINR(rb.grand_total)}
                    </span>
                    <button
                      onClick={() => router.push(`/bills/${rb.id}/print`)}
                      className="px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 font-semibold"
                    >
                      Print
                    </button>
                    {userRole === "owner" && rb.status !== "void" && (
                      <button
                        onClick={() => {
                          setVoidTarget(rb);
                          setVoidReason("");
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 font-semibold"
                      >
                        <Ban className="w-3 h-3" />
                        Void
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Void Bill Confirmation Modal */}
      {voidTarget && (
        <div className="fixed inset-0 z-[95] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full p-4 sm:p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <h3 className="text-base font-bold text-[#111318] shrink-0">
              Void Bill {voidTarget.bill_no}?
            </h3>
            <p className="text-xs text-slate-500 mt-1 shrink-0">
              This will cancel the bill ({formatINR(voidTarget.grand_total)}), restore spare parts stock, and record an audit entry.
            </p>
            <form onSubmit={handleVoidBill} className="mt-3 space-y-3 text-xs overflow-y-auto">
              <input
                required
                minLength={3}
                placeholder="Mandatory reason for voiding (e.g. Wrong item billed)"
                value={voidReason}
                onChange={(e) => setVoidReason(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
              <div className="flex justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  disabled={voiding}
                  onClick={() => setVoidTarget(null)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={voiding}
                  className="px-4 py-2 rounded-xl font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-60"
                >
                  {voiding ? "Voiding..." : "Confirm Void Bill"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      <ConfirmModal
        open={confirmHoldOpen}
        title="Hold Bill for Later?"
        message="This will save the current items, customer details, and discount in Held Bills without deducting stock or generating an invoice number."
        confirmLabel="Hold Bill"
        onConfirm={() => {
          setConfirmHoldOpen(false);
          handleSave("held", false, true);
        }}
        onCancel={() => setConfirmHoldOpen(false)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}

export default function BillingPage() {
  return (
    <Suspense
      fallback={
        <div className="p-8 text-xs text-slate-500">
          Loading billing counter...
        </div>
      }
    >
      <BillingContent />
    </Suspense>
  );
}
