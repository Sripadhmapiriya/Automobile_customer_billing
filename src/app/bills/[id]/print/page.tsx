"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Printer, MessageCircle } from "lucide-react";
import { MotokraftLogo } from "@/components/MotokraftLogo";
import { buildWhatsAppUrl, formatINR } from "@/lib/format";

interface Bill {
  id: number;
  bill_no: string;
  customer_name: string;
  customer_phone: string;
  vehicle_no: string;
  vehicle_model: string;
  is_gst: boolean;
  subtotal: number;
  gst_total: number;
  discount_amount: number;
  grand_total: number;
  paid_amount: number;
  balance_amount: number;
  status: string;
  void_reason?: string;
  payment_mode: string;
  created_at: string;
}

interface BillItem {
  id: number;
  hsn_code?: string;
  item_name: string;
  qty: number;
  unit_price: number;
  gst_rate: number;
  gst_amount: number;
  line_total: number;
  mechanic_name: string;
}

interface ShopSettings {
  shop_name: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  invoice_footer: string;
  logo_url?: string;
}

export default function BillPrintPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [bill, setBill] = useState<Bill | null>(null);
  const [items, setItems] = useState<BillItem[]>([]);
  const [settings, setSettings] = useState<ShopSettings | null>(null);
  const [mode, setMode] = useState<"a4" | "thermal">("a4");

  useEffect(() => {
    fetch(`/api/bills/${id}`)
      .then((r) => r.json())
      .then((d) => {
        setBill(d.bill);
        setItems(d.items || []);
        setSettings(d.settings);
      });
  }, [id]);

  if (!bill) {
    return (
      <div className="min-h-screen bg-[#F4F5F9] flex items-center justify-center text-xs text-slate-500">
        Loading invoice...
      </div>
    );
  }

  const waMsg = `Hello ${bill.customer_name}, here is your Motokraft bill (${bill.bill_no}) for ${
    bill.vehicle_no || "your bike"
  }. Total Paid: ${formatINR(bill.grand_total)} via ${bill.payment_mode.toUpperCase()}. Thank you!`;

  return (
    <div className="min-h-screen bg-[#F4F5F9] p-4 md:p-8 print:bg-white print:p-0">
      {/* Top Toolbar (Hidden when printing) */}
      <div className="max-w-3xl mx-auto mb-5 flex flex-wrap items-center justify-between gap-3 no-print">
        <button
          onClick={() => router.push("/billing")}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          Back to Counter
        </button>

        <div className="flex items-center gap-2">
          <div className="inline-flex bg-white p-1 rounded-full border border-slate-200">
            <button
              onClick={() => setMode("a4")}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                mode === "a4" ? "bg-[#0F1115] text-white" : "text-slate-600"
              }`}
            >
              A4 / A5 Printer
            </button>
            <button
              onClick={() => setMode("thermal")}
              className={`px-3.5 py-1 rounded-full text-xs font-semibold ${
                mode === "thermal" ? "bg-[#0F1115] text-white" : "text-slate-600"
              }`}
            >
              80mm Thermal
            </button>
          </div>

          {bill.customer_phone && (
            <a
              href={buildWhatsAppUrl(bill.customer_phone, waMsg)}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-emerald-600 text-white text-xs font-semibold"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              WhatsApp
            </a>
          )}

          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-5 py-2 rounded-full bg-[#7CB338] text-white text-xs font-semibold shadow-sm"
          >
            <Printer className="w-3.5 h-3.5" />
            Print Bill
          </button>
        </div>
      </div>

      {/* Printable Invoice */}
      <div
        className={`mx-auto bg-white shadow-lg print:shadow-none ${
          mode === "thermal"
            ? "max-w-[320px] p-4 text-[11px] font-mono rounded-xl"
            : "max-w-3xl p-8 text-xs rounded-3xl"
        }`}
      >
        {/* Shop Header */}
        <div
          className={`flex ${
            mode === "thermal"
              ? "flex-col items-center text-center border-b border-dashed border-slate-300 pb-3"
              : "justify-between items-start border-b border-slate-200 pb-5"
          }`}
        >
          <div>
            <div className={`flex items-center gap-2.5 ${mode === "thermal" ? "justify-center" : ""}`}>
              {settings?.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.logo_url}
                  alt={settings.shop_name || "Shop Logo"}
                  className={mode === "thermal" ? "w-8 h-8 object-contain" : "w-10 h-10 object-contain rounded-lg"}
                />
              ) : (
                <MotokraftLogo
                  size={mode === "thermal" ? 28 : 36}
                  showText={false}
                  lightText={false}
                />
              )}
              <div className="text-left">
                <div className="text-[15px] font-bold tracking-tight text-[#111318]">
                  {settings?.shop_name || "Motokraft"}
                </div>
                <div className="text-[11px] font-medium text-slate-500">
                  {settings?.tagline || "Service & Billing"}
                </div>
              </div>
            </div>
            <p className="text-slate-500 mt-1.5">{settings?.address}</p>
            <p className="text-slate-500">
              Phone: {settings?.phone}
              {bill.is_gst && settings?.gstin ? ` · GSTIN: ${settings.gstin}` : ""}
            </p>
          </div>
          <div className={mode === "thermal" ? "mt-2" : "text-right"}>
            <div className="font-bold uppercase tracking-wider text-sm text-[#111318]">
              {bill.status === "void"
                ? "VOIDED INVOICE"
                : bill.is_gst
                ? "Tax Invoice"
                : "Service Estimate"}
            </div>
            <div className="font-semibold text-[#7CB338] mt-0.5">{bill.bill_no}</div>
            {bill.status === "void" && bill.void_reason && (
              <div className="text-[10px] font-bold text-rose-600">
                Reason: {bill.void_reason}
              </div>
            )}
            <div className="text-slate-500">
              {new Date(bill.created_at).toLocaleString("en-IN")}
            </div>
          </div>
        </div>

        {/* Customer Details */}
        <div className="py-3 border-b border-dashed border-slate-200 flex flex-wrap justify-between gap-2">
          <div>
            <span className="text-slate-400">Customer: </span>
            <strong className="text-[#111318]">{bill.customer_name}</strong>
            {bill.customer_phone && (
              <span className="text-slate-500"> ({bill.customer_phone})</span>
            )}
          </div>
          {bill.vehicle_no && (
            <div>
              <span className="text-slate-400">Vehicle: </span>
              <strong className="text-[#111318]">{bill.vehicle_no}</strong>
              {bill.vehicle_model && (
                <span className="text-slate-500"> · {bill.vehicle_model}</span>
              )}
            </div>
          )}
        </div>

        {/* Items Table */}
        {mode === "thermal" ? (
          <div className="my-3 divide-y divide-dashed divide-slate-200">
            <div className="flex justify-between text-[9px] uppercase text-slate-500 pb-1 font-bold">
              <span>Item / Qty × Rate</span>
              <span>Amount</span>
            </div>
            {items.map((it) => (
              <div key={it.id} className="py-1.5">
                <div className="font-semibold text-[#111318] leading-snug">
                  {it.item_name}
                </div>
                <div className="flex justify-between text-[10px] text-slate-600 mt-0.5">
                  <span>
                    {it.qty} × {formatINR(it.unit_price)}
                    {bill.is_gst ? ` (GST ${it.gst_rate}%)` : ""}
                  </span>
                  <span className="font-bold text-[#111318]">
                    {formatINR(it.line_total)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <table className="w-full text-left my-3">
            <thead>
              <tr className="border-b border-slate-200 text-slate-400 uppercase text-[10px]">
                <th className="py-2">Item</th>
                {bill.is_gst && <th className="py-2">HSN</th>}
                <th className="py-2 text-center">Qty</th>
                <th className="py-2 text-right">Rate</th>
                {bill.is_gst && <th className="py-2 text-right">GST</th>}
                <th className="py-2 text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((it) => (
                <tr key={it.id}>
                  <td className="py-2 pr-2 font-medium text-[#111318]">
                    {it.item_name}
                  </td>
                  {bill.is_gst && (
                    <td className="py-2 pr-2 text-slate-500 font-mono text-[10px]">
                      {it.hsn_code || "8714"}
                    </td>
                  )}
                  <td className="py-2 text-center">{it.qty}</td>
                  <td className="py-2 text-right">{formatINR(it.unit_price)}</td>
                  {bill.is_gst && (
                    <td className="py-2 text-right text-slate-500">
                      {it.gst_rate}%
                    </td>
                  )}
                  <td className="py-2 text-right font-semibold">
                    {formatINR(it.line_total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}

        {/* Totals */}
        <div className="border-t border-dashed border-slate-300 pt-3 space-y-1">
          <div className="flex justify-between text-slate-500">
            <span>Subtotal</span>
            <span>{formatINR(bill.subtotal)}</span>
          </div>
          {bill.is_gst && (
            <>
              <div className="flex justify-between text-slate-500">
                <span>CGST</span>
                <span>{formatINR(Number(bill.gst_total) / 2)}</span>
              </div>
              <div className="flex justify-between text-slate-500">
                <span>SGST</span>
                <span>{formatINR(Number(bill.gst_total) / 2)}</span>
              </div>
            </>
          )}
          {Number(bill.discount_amount) > 0 && (
            <div className="flex justify-between text-emerald-600">
              <span>Discount</span>
              <span>- {formatINR(bill.discount_amount)}</span>
            </div>
          )}
          <div className="flex justify-between text-base font-bold text-[#111318] pt-1 border-t border-slate-200">
            <span>
              Grand Total (
              {bill.status === "void"
                ? "VOIDED"
                : bill.status === "due"
                ? "DUE / PAY LATER"
                : bill.status === "partial"
                ? "PART PAID"
                : bill.payment_mode.toUpperCase()}
              )
            </span>
            <span>{formatINR(bill.grand_total)}</span>
          </div>
          {Number(bill.balance_amount) > 0 && (
            <>
              <div className="flex justify-between text-xs font-semibold text-emerald-700">
                <span>Paid Amount</span>
                <span>{formatINR(bill.paid_amount)}</span>
              </div>
              <div className="flex justify-between text-xs font-bold text-rose-600">
                <span>Balance Due</span>
                <span>{formatINR(bill.balance_amount)}</span>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="mt-6 pt-3 border-t border-slate-100 text-center text-[11px] text-slate-500">
          {settings?.invoice_footer}
        </div>
      </div>
    </div>
  );
}
