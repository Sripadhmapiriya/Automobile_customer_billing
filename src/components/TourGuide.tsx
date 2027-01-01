"use client";

import React, { useCallback, useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { X, ChevronRight, ChevronLeft, Sparkles, CheckCircle2 } from "lucide-react";

interface CoachStep {
  target: string;
  route: string;
  section: string;
  title: string;
  description: string;
}

const COACH_STEPS: CoachStep[] = [
  {
    target: "dash-new-bill",
    route: "/",
    section: "Dashboard",
    title: "Create a Bill Anytime",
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
      "When a bike arrives, click '+ New Job Card' to record customer phone, vehicle no, KM reading, damage notes & approx quote.",
  },
  {
    target: "jc-issue-btn",
    route: "/job-cards",
    section: "Job Cards",
    title: "Issue Parts for a Mechanic",
    description:
      "Click 'Issue Part (Mechanic)' when a mechanic asks for a spare part. Select the mechanic's name — stock deducts automatically!",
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
      "Toggle GST / Non-GST, enter Discount, pick Cash / UPI / Card, toggle WhatsApp, and press F9 (Save and print) for A4 or 80mm receipt.",
  },
  {
    target: "inv-add-btn",
    route: "/inventory",
    section: "Spare Parts",
    title: "Add New Spare Parts & GST %",
    description:
      "Click '+ Add Part / Labour' to add new items with their own item-wise GST rate (5%, 12%, 18%, or 28%).",
  },
  {
    target: "inv-stockin-btn",
    route: "/inventory",
    section: "Spare Parts",
    title: "Add Stock (Stock-In)",
    description:
      "When new stock arrives from your supplier, click 'Stock-In' on any part to add quantity and update buy price.",
  },
  {
    target: "mech-cards",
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
    title: "Search History & Send Reminders",
    description:
      "Search any Vehicle No or Mobile No to view past service bills, or send 1-click WhatsApp reminders for bikes due for service.",
  },
];

export const TOUR_STORAGE_KEY = "motokraft_active_tour_step";
export const TOUR_DONE_KEY = "motokraft_tour_done";

export function TourGuide({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [step, setStep] = useState<number>(() => {
    if (typeof window !== "undefined") {
      const saved = sessionStorage.getItem(TOUR_STORAGE_KEY);
      if (saved !== null) return Number(saved) || 0;
    }
    return 0;
  });
  const [rect, setRect] = useState<DOMRect | null>(null);

  const current = COACH_STEPS[step] || COACH_STEPS[0];
  const isLast = step === COACH_STEPS.length - 1;

  const finishTour = useCallback(() => {
    sessionStorage.removeItem(TOUR_STORAGE_KEY);
    localStorage.setItem(TOUR_DONE_KEY, "1");
    setRect(null);
    setStep(0);
    onClose();
  }, [onClose]);

  const goToStep = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(COACH_STEPS.length - 1, nextIdx));
      sessionStorage.setItem(TOUR_STORAGE_KEY, String(clamped));
      setStep(clamped);
      const targetRoute = COACH_STEPS[clamped].route;
      if (pathname !== targetRoute) {
        setRect(null);
        router.push(targetRoute);
      }
    },
    [pathname, router]
  );

  // Navigate if needed & locate target element in DOM
  useEffect(() => {
    if (!open) return;

    sessionStorage.setItem(TOUR_STORAGE_KEY, String(step));

    if (pathname !== current.route) {
      setRect(null);
      router.push(current.route);
      return;
    }

    let attempts = 0;
    let rafId = 0;
    let timerId: ReturnType<typeof setTimeout>;

    const measure = () => {
      const el = document.querySelector(`[data-tour="${current.target}"]`);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "center" });
        // Re-measure after smooth scroll settles
        timerId = setTimeout(() => {
          const r = el.getBoundingClientRect();
          setRect(r);
        }, 280);
      } else if (attempts < 25) {
        attempts += 1;
        timerId = setTimeout(measure, 150);
      } else {
        setRect(null);
      }
    };

    measure();

    const onResizeOrScroll = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const el = document.querySelector(`[data-tour="${current.target}"]`);
        if (el) setRect(el.getBoundingClientRect());
      });
    };

    window.addEventListener("resize", onResizeOrScroll);
    window.addEventListener("scroll", onResizeOrScroll, true);

    return () => {
      clearTimeout(timerId);
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", onResizeOrScroll);
      window.removeEventListener("scroll", onResizeOrScroll, true);
    };
  }, [open, step, pathname, current.route, current.target, router]);

  if (!open) return null;

  // Compute tooltip position safely within viewport
  const vw = typeof window !== "undefined" ? window.innerWidth : 1200;
  const vh = typeof window !== "undefined" ? window.innerHeight : 800;
  const cardWidth = Math.min(360, vw - 24);
  const pad = 10;

  let tooltipTop = Math.max(16, vh / 2 - 120);
  let tooltipLeft = Math.max(12, vw / 2 - cardWidth / 2);

  if (rect) {
    const spaceBelow = vh - rect.bottom;
    if (spaceBelow > 240) {
      tooltipTop = rect.bottom + 16;
    } else if (rect.top > 240) {
      tooltipTop = Math.max(16, rect.top - 230);
    } else {
      tooltipTop = Math.max(16, Math.min(vh - 240, rect.top + 12));
    }

    tooltipLeft = Math.max(
      12,
      Math.min(vw - cardWidth - 12, rect.left + rect.width / 2 - cardWidth / 2)
    );
  }

  return (
    <div className="fixed inset-0 z-50 pointer-events-none no-print">
      {/* Spotlight Cutout */}
      {rect ? (
        <div
          className="fixed rounded-2xl transition-all duration-300 pointer-events-none ring-4 ring-[#FF4D15] ring-offset-2 ring-offset-transparent"
          style={{
            top: rect.top - pad / 2,
            left: rect.left - pad / 2,
            width: rect.width + pad,
            height: rect.height + pad,
            boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.62)",
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-slate-950/60 transition-opacity" />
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
        <div className="bg-[#131722] px-4 py-3 text-white flex items-center justify-between">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#FF7A50]">
            <Sparkles className="w-3.5 h-3.5" />
            <span>
              {step + 1} / {COACH_STEPS.length} · {current.section}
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
            className="h-full bg-[#FF4D15] transition-all duration-300"
            style={{ width: `${((step + 1) / COACH_STEPS.length) * 100}%` }}
          />
        </div>

        <div className="p-4">
          <h4 className="text-sm font-bold text-[#141824]">{current.title}</h4>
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
              {step > 0 && (
                <button
                  onClick={() => goToStep(step - 1)}
                  className="inline-flex items-center gap-0.5 px-3 py-1.5 rounded-xl text-xs font-semibold border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  Back
                </button>
              )}
              {!isLast ? (
                <button
                  onClick={() => goToStep(step + 1)}
                  className="inline-flex items-center gap-0.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#FF4D15] hover:bg-[#E6410E] text-white"
                >
                  Next
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  onClick={finishTour}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-[#131722] text-white"
                >
                  Done
                  <CheckCircle2 className="w-3.5 h-3.5 text-[#FF4D15]" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
