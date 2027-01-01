"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LayoutDashboard,
  Wrench,
  Receipt,
  Package,
  Users,
  UserCheck,
  Wallet,
  Settings,
  LogOut,
  Compass,
  Menu,
  X,
} from "lucide-react";
import { MotokraftLogo } from "./MotokraftLogo";
import { MotokraftLoader } from "./MotokraftLoader";
import { AutomobileBackdrop } from "./AutomobileBackdrop";
import { TourGuide, TOUR_DONE_KEY, TOUR_STORAGE_KEY } from "./TourGuide";

export interface AppUser {
  id: number;
  name: string;
  email: string;
  role: "owner" | "staff";
}

interface NavItem {
  label: string;
  href: string;
  icon: React.ReactNode;
  ownerOnly?: boolean;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
  { label: "Billing Counter", href: "/billing", icon: <Receipt className="w-4 h-4" /> },
  { label: "Job Cards", href: "/job-cards", icon: <Wrench className="w-4 h-4" /> },
  { label: "Spare Parts", href: "/inventory", icon: <Package className="w-4 h-4" /> },
  { label: "Mechanics Log", href: "/mechanics", icon: <Users className="w-4 h-4" /> },
  { label: "Customers & Due", href: "/customers", icon: <UserCheck className="w-4 h-4" /> },
  { label: "Expenses & Close", href: "/expenses", icon: <Wallet className="w-4 h-4" />, ownerOnly: true },
  { label: "Shop Settings", href: "/settings", icon: <Settings className="w-4 h-4" />, ownerOnly: true },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  useEffect(() => {
    let active = true;

    try {
      const cached = sessionStorage.getItem("motokraft_user");
      if (cached) {
        setUser(JSON.parse(cached) as AppUser);
        setLoading(false);
      }
    } catch {
      // ignore storage errors
    }

    const checkAuth = () => {
      fetch("/api/auth/me", { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (!active) return;
          if (!data?.user) {
            sessionStorage.removeItem("motokraft_user");
            router.replace("/login");
            return;
          }
          sessionStorage.setItem("motokraft_user", JSON.stringify(data.user));
          setUser(data.user);
          setLoading(false);
          if (
            sessionStorage.getItem(TOUR_STORAGE_KEY) !== null ||
            !localStorage.getItem(TOUR_DONE_KEY)
          ) {
            setTourOpen(true);
          }
        })
        .catch(() => {
          if (active) {
            sessionStorage.removeItem("motokraft_user");
            router.replace("/login");
          }
        });
    };

    checkAuth();
    window.addEventListener("pageshow", checkAuth);
    return () => {
      active = false;
      window.removeEventListener("pageshow", checkAuth);
    };
  }, [router]);

  const handleLogout = async () => {
    sessionStorage.removeItem("motokraft_user");
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F4F5F9] flex items-center justify-center">
        <MotokraftLoader label="Loading Motokraft workspace..." />
      </div>
    );
  }

  const visibleNav = NAV_ITEMS.filter(
    (item) => !item.ownerOnly || user?.role === "owner"
  );

  const isOwnerOnlyRoute =
    pathname.startsWith("/expenses") || pathname.startsWith("/settings");
  const isBlockedForStaff = user?.role !== "owner" && isOwnerOnlyRoute;

  const initials =
    user?.name
      .split(" ")
      .map((p) => p[0])
      .slice(0, 2)
      .join("")
      .toUpperCase() || "MK";

  const sidebarContent = (
    <div className="flex flex-col h-full max-h-screen bg-[#131722] text-white rounded-[24px] p-4 shadow-xl overflow-y-auto [scrollbar-width:thin]">
      {/* Brand */}
      <div className="px-2 pt-1 pb-4 border-b border-white/10 flex items-center justify-between shrink-0">
        <MotokraftLogo size={36} lightText />
        <button
          onClick={() => setMobileOpen(false)}
          className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white"
          aria-label="Close menu"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Nav Links */}
      <nav className="flex-1 min-h-0 overflow-y-auto py-3 space-y-1">
        {visibleNav.map((item) => {
          const active =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setMobileOpen(false)}
              className={`group flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${
                active
                  ? "bg-[#FF4D15] text-white shadow-md shadow-[#FF4D15]/25 translate-x-0.5"
                  : "text-slate-300 hover:bg-white/8 hover:text-white hover:translate-x-1"
              }`}
            >
              <span className="transition-transform duration-200 group-hover:scale-110">
                {item.icon}
              </span>
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      {/* Tour Guide Button */}
      <button
        onClick={() => {
          setMobileOpen(false);
          sessionStorage.setItem(TOUR_STORAGE_KEY, "0");
          setTourOpen(true);
        }}
        className="mb-3 flex items-center justify-center gap-2 w-full px-3.5 py-2.5 rounded-xl text-xs font-semibold bg-white/10 hover:bg-white/15 text-[#FF8A65] border border-white/10 transition cursor-pointer"
      >
        <Compass className="w-4 h-4" />
        Interactive Tour Guide
      </button>

      {/* User Card */}
      <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-2 px-1">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-full bg-[#FF4D15] flex items-center justify-center text-xs font-bold text-white shrink-0">
            {initials}
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-white truncate">
              {user?.name}
            </div>
            <div className="text-[11px] text-slate-400 capitalize">
              {user?.role === "owner" ? "Owner" : "Billing Staff"}
            </div>
          </div>
        </div>
        <button
          onClick={handleLogout}
          title="Logout"
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
        >
          <LogOut className="w-4 h-4" />
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F4F5F9] flex relative">
      <AutomobileBackdrop />
      {/* Desktop Floating Sidebar */}
      <aside className="hidden lg:block w-[248px] shrink-0 p-3 sticky top-0 h-screen no-print z-10">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex no-print">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-[264px] p-3 h-full z-50">
            {sidebarContent}
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col relative z-10">
        {/* Mobile Top Bar */}
        <header className="lg:hidden sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200 px-4 py-3 flex items-center justify-between no-print">
          <button
            onClick={() => setMobileOpen(true)}
            className="p-2 rounded-xl bg-slate-100 text-slate-700"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <MotokraftLogo size={30} lightText={false} />
          <button
            onClick={() => {
              sessionStorage.setItem(TOUR_STORAGE_KEY, "0");
              setTourOpen(true);
            }}
            className="p-2 rounded-xl bg-[#FF4D15]/10 text-[#FF4D15]"
            aria-label="Tour Guide"
          >
            <Compass className="w-5 h-5" />
          </button>
        </header>

        <main
          key={pathname}
          className="flex-1 p-4 pb-24 md:p-6 lg:pb-6 max-w-[1440px] w-full mx-auto animate-page-enter"
        >
          {isBlockedForStaff ? (
            <div className="max-w-md mx-auto mt-16 bg-white rounded-3xl p-8 border border-slate-200 text-center shadow-sm">
              <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center mx-auto mb-3 font-bold text-lg">
                !
              </div>
              <h2 className="text-lg font-bold text-[#141824]">Not Permitted</h2>
              <p className="text-xs text-slate-500 mt-1.5">
                Only the Shop Owner can access Expenses, Day Close, and Shop Settings.
              </p>
              <Link
                href="/"
                className="inline-block mt-5 px-5 py-2.5 rounded-xl bg-[#FF4D15] text-white text-xs font-semibold"
              >
                Back to Dashboard
              </Link>
            </div>
          ) : (
            children
          )}
        </main>

        {/* Mobile Bottom Quick-Nav Bar */}
        <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-[#131722]/95 backdrop-blur-md border-t border-white/10 px-2 py-1.5 grid grid-cols-4 gap-1 no-print">
          {[
            { label: "Home", href: "/", icon: <LayoutDashboard className="w-4 h-4" /> },
            { label: "Billing", href: "/billing", icon: <Receipt className="w-4 h-4" /> },
            { label: "Jobs", href: "/job-cards", icon: <Wrench className="w-4 h-4" /> },
            { label: "Stock", href: "/inventory", icon: <Package className="w-4 h-4" /> },
          ].map((tab) => {
            const active =
              tab.href === "/" ? pathname === "/" : pathname.startsWith(tab.href);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                className={`flex flex-col items-center justify-center py-1.5 rounded-xl text-[10px] font-semibold transition ${
                  active ? "text-[#FF4D15] bg-white/10" : "text-slate-300"
                }`}
              >
                {tab.icon}
                <span className="mt-0.5">{tab.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <TourGuide open={tourOpen} onClose={() => setTourOpen(false)} />
    </div>
  );
}
