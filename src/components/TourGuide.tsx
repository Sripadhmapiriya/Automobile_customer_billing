"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X, ChevronRight, ChevronLeft, Sparkles, CheckCircle2 } from "lucide-react";

interface CoachStep {
  target: string;
  fallbackTarget?: string;
  route: string;
  section: string;
  title: string;
  description: string;
  ownerOnly?: boolean;
}

const ALL_COACH_STEPS: CoachStep[] = [
  {
    target: "dash-new-bill",
    route: "/",
    section: "Dashboard",
    title: "Welcome to Kiwi Automobile Software",
    description:
      "Click 'New bill +' here to open the fast Billing Counter for walk-in spare parts or completed bikes.",
  },
  {
    target: "dash-close-day",
    route: "/",
    section: "Dashboard",
    title: "Close the Day at Closing Time",
    description:
      "At the end of the day, click 'Close the day' to tally Cash, UPI, Card, and Petty Cash expenses in one click.",
    ownerOnly: true,
  },
  {
    target: "dash-waiting",
    route: "/",
    section: "Dashboard",
    title: "Daily Action Alerts",
    description:
      "This dark panel alerts you about low-stock parts, bikes ready for pickup, and upcoming service reminders.",
  },
  {
    target: "jc-new-btn",
    route: "/job-cards",
    section: "Job Cards",
    title: "Check-in a Bike (New Job Card)",
    description:
      "When a bike arrives, click '+ New Job Card' to record customer phone, vehicle no, fuel level, damage photos & signature.",
  },
  {
    target: "jc-issue-btn",
    fallbackTarget: "jc-new-btn",
    route: "/job-cards",
    section: "Job Cards",
    title: "Issue Parts for a Mechanic",
    description:
      "Click 'Issue Part' when a mechanic asks for a spare part. Select the mechanic's name — stock deducts automatically!",
  },
  {
    target: "bill-import",
    route: "/billing",
    section: "Billing Counter",
    title: "Import a Job Card into the Bill",
    description:
      "Click 'Import Job Card' to pull all issued spare parts & labour straight into the bill, or just add walk-in parts below.",
  },
  {
    target: "bill-search",
    route: "/billing",
    section: "Billing Counter",
    title: "Fast Search (F2) & Quick Add",
    description:
      "Press F2 or type any spare part / labour name here, or tap the Quick Add category pills below to add items.",
  },
  {
    target: "bill-checkout",
    route: "/billing",
    section: "Billing Counter",
    title: "GST, Payment Mode & Save (F9)",
    description:
      "Toggle GST / Non-GST, enter Discount or Pay Later, pick Cash / UPI / Card, and press F9 (Save and print) for A4 or 80mm receipt.",
  },
  {
    target: "inv-add-btn",
    route: "/inventory",
    section: "Spare Parts",
    title: "Add New Spare Parts & HSN/GST",
    description:
      "Click '+ Add Part / Labour' to add items with HSN code and item-wise GST rate (5%, 12%, 18%, or 28%).",
  },
  {
    target: "inv-stockin-btn",
    fallbackTarget: "inv-add-btn",
    route: "/inventory",
    section: "Spare Parts",
    title: "Add Stock & Credit Purchases",
    description:
      "When new stock arrives from your dealer, click 'Stock-In' to add quantity and record cash or credit purchase.",
  },
  {
    target: "mech-cards",
    fallbackTarget: "mech-add-btn",
    route: "/mechanics",
    section: "Mechanics Log",
    title: "Track Mechanic Parts Usage",
    description:
      "Click any mechanic card here to filter and see every spare part they requested and how many jobs they handled.",
  },
  {
    target: "cust-search",
    route: "/customers",
    section: "Customers & Due",
    title: "Search History, Dues & Reminders",
    description:
      "Search any Vehicle No or Mobile No to view past bills, collect pending dues, or send 1-click WhatsApp service reminders.",
  },
];

export const TOUR_STORAGE_KEY = "motokraft_active_tour_step";
export const TOUR_DONE_KEY = "motokraft_tour_done";

export function TourGuide({
  open,
  role = "owner",
  onClose,
}: {
  open: boolean;
  role?: "owner" | "staff";
  onClose: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const steps = ALL_COACH_STEPS.filter((s) => !s.ownerOnly || role === "owner");

  const [step, setStep] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem(TOUR_STORAGE_KEY);
      if (saved !== null) return Number(saved) || 0;
    }
    return 0;
  });
  const [rect, setRect] = useState<DOMRect | null>(null);

  const safeStep = Math.min(step, steps.length - 1);
  const current = steps[safeStep] || steps[0];
  const isLast = safeStep === steps.length - 1;

  const finishTour = useCallback(() => {
    sessionStorage.removeItem(TOUR_STORAGE_KEY);
    localStorage.setItem(TOUR_DONE_KEY, "1");
    setRect(null);
    setStep(0);
    onClose();
  }, [onClose]);

  const goToStep = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(steps.length - 1, nextIdx));
      sessionStorage.setItem(TOUR_STORAGE_KEY, String(clamped));
      setStep(clamped);
      const targetRoute = steps[clamped].route;
      if (pathname !== targetRoute) {
        setRect(null);
        router.push(targetRoute);
      }
    },
    [pathname, router, steps]
  );

  // Navigate if needed & continuously watch DOM until target appears
  useEffect(() => {
    if (!open) return;

    sessionStorage.setItem(TOUR_STORAGE_KEY, String(safeStep));

    if (pathname !== current.route) {
      setRect(null);
      router.push(current.route);
      return;
    }

    let lastScrolledEl: Element | null = null;

    const isVisible = (candidate: Element | null): candidate is Element => {
      if (!candidate) return false;
      const r = candidate.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    };

    const findAndMeasure = () => {
      const primary = document.querySelector(`[data-tour="${current.target}"]`);
      const fallback = current.fallbackTarget
        ? document.querySelector(`[data-tour="${current.fallbackTarget}"]`)
        : null;
      const el = isVisible(primary) ? primary : isVisible(fallback) ? fallback : null;

      if (el) {
        if (lastScrolledEl !== el) {
          lastScrolledEl = el;
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          setTimeout(() => {
            setRect(el.getBoundingClientRect());
          }, 260);
        } else {
          setRect(el.getBoundingClientRect());
        }
      }
    };

    findAndMeasure();
    const intervalId = setInterval(findAndMeasure, 220);
    const observer = new MutationObserver(findAndMeasure);
    observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener("resize", findAndMeasure);
    window.addEventListener("scroll", findAndMeasure, true);

    return () => {
      clearInterval(intervalId);
      observer.disconnect();
      window.removeEventListener("resize", findAndMeasure);
      window.removeEventListener("scroll", findAndMeasure, true);
    };
  }, [open, safeStep, pathname, current.route, current.target, current.fallbackTarget, router]);

  if (!open) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const cardWidth = Math.min(360, vw - 24);
  const pad = 10;

  let tooltipTop = Math.max(16, vh / 2 - 120);
  let tooltipLeft = Math.max(12, vw / 2 - cardWidth / 2);

  if (rect) {
    const spaceBelow = vh - rect.bottom;
    if (spaceBelow > 250) {
      tooltipTop = rect.bottom + 14;
    } else if (rect.top > 250) {
      tooltipTop = Math.max(16, rect.top - 240);
    } else {
      tooltipTop = Math.max(16, Math.min(vh - 260, rect.top + 12));
    }

    tooltipLeft = Math.max(
      12,
      Math.min(vw - cardWidth - 12, rect.left + rect.width / 2 - cardWidth / 2)
    );
  }

  return (
    <div className="fixed inset-0 z-[100] pointer-events-none no-print">
      {/* Spotlight Cutout */}
      {rect ? (
        <div
          className="fixed rounded-2xl transition-all duration-300 pointer-events-none ring-4 ring-[#7CB338] ring-offset-2 ring-offset-transparent"
          style={{
            top: rect.top - pad / 2,
            left: rect.left - pad / 2,
            width: rect.width + pad,
            height: rect.height + pad,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.58)",
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-slate-950/55 transition-opacity" />
      )}

      {/* Floating Coachmark Card */}
      <div
        className="fixed pointer-events-auto bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden transition-all duration-300"
        style={{
          top: tooltipTop,
          left: tooltipLeft,
          width: cardWidth,
        }}
      >
        <div className="bg-[#0F1115] px-4 py-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#95C951]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {safeStep + 1} / {steps.length} · {current.section}
            </span>
          </div>
          <button
            onClick={finishTour}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
            aria-label="Close tour"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="h-1 bg-slate-100">
          <div
            className="h-full bg-[#7CB338] transition-all duration-300"
            style={{ width: `${((safeStep + 1) / steps.length) * 100}%` }}
          />
        </div>

        <div className="p-4">
          <h4 className="text-sm font-bold text-[#111318]">{current.title}</h4>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
            {current.description}
          </p>

          <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
            <button
              onClick={finishTour}
              className="text-[11px] font-semibold text-slate-400 hover:text-slate-700"
            >
              Skip tour
            </button>

            <div className="flex items-center gap-1.5">
              {safeStep > 0 && (
                <button
                  onClick={() => goToStep(safeStep - 1)}
                  className="inline-flex items-center gap-0.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}
              {!isLast ? (
                <button
                  onClick={() => goToStep(safeStep + 1)}
                  className="inline-flex items-center gap-0.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#7CB338] hover:bg-[#689A2C] text-white"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={finishTour}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#0F1115] text-white"
                >
                  Done
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#7CB338]" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
