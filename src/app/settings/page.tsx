"use client";

import React, { useEffect, useState } from "react";
import { Save, UserPlus, CheckCircle2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";

interface SettingsData {
  shop_name: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  invoice_footer: string;
}

interface StaffUser {
  id: number;
  name: string;
  email: string;
  role: string;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData>({
    shop_name: "Motokraft",
    tagline: "",
    address: "",
    phone: "",
    gstin: "",
    invoice_footer: "",
  });
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [savedMsg, setSavedMsg] = useState("");
  const [newUser, setNewUser] = useState({
    name: "",
    email: "",
    password: "",
    role: "staff",
  });

  const load = () => {
    fetch("/api/settings")
      .then((r) => r.json())
      .then((d) => {
        if (d.settings) setSettings(d.settings);
        if (d.users) setUsers(d.users);
      });
  };

  useEffect(() => {
    load();
  }, []);

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      setSavedMsg("Shop details saved!");
      setTimeout(() => setSavedMsg(""), 3000);
    }
  };

  const addUser = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newUser),
    });
    if (res.ok) {
      setNewUser({ name: "", email: "", password: "", role: "staff" });
      load();
    }
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#141824]">
          Shop <span className="text-[#FF4D15]">Settings</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Update invoice header details, GSTIN, and manage Owner / Billing Staff logins.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Shop Profile */}
        <form
          onSubmit={saveSettings}
          className="lg:col-span-7 bg-white rounded-3xl p-6 border border-slate-200/80 space-y-4 text-xs"
        >
          <h2 className="text-sm font-bold text-[#141824]">
            Shop &amp; Invoice Details
          </h2>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Shop Name
              </label>
              <input
                value={settings.shop_name}
                onChange={(e) =>
                  setSettings({ ...settings, shop_name: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
            <div>
              <label className="font-semibold text-slate-600 block mb-1">
                Phone Number
              </label>
              <input
                value={settings.phone}
                onChange={(e) =>
                  setSettings({ ...settings, phone: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1">
              GSTIN
            </label>
            <input
              value={settings.gstin}
              onChange={(e) =>
                setSettings({ ...settings, gstin: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 uppercase"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1">
              Shop Address
            </label>
            <textarea
              rows={2}
              value={settings.address}
              onChange={(e) =>
                setSettings({ ...settings, address: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div>
            <label className="font-semibold text-slate-600 block mb-1">
              Invoice Footer Note
            </label>
            <input
              value={settings.invoice_footer}
              onChange={(e) =>
                setSettings({ ...settings, invoice_footer: e.target.value })
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
            />
          </div>

          <div className="flex items-center justify-between pt-2">
            {savedMsg ? (
              <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                <CheckCircle2 className="w-4 h-4" />
                {savedMsg}
              </span>
            ) : (
              <span />
            )}

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#FF4D15] text-white font-semibold hover:bg-[#E6410E]"
            >
              <Save className="w-4 h-4" />
              Save Settings
            </button>
          </div>
        </form>

        {/* User Management */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-6 border border-slate-200/80 space-y-5 text-xs">
          <div>
            <h2 className="text-sm font-bold text-[#141824] mb-3">
              Staff &amp; Owner Accounts
            </h2>
            <div className="space-y-2">
              {users.map((u) => (
                <div
                  key={u.id}
                  className="flex items-center justify-between bg-[#F4F5F9] px-3.5 py-2.5 rounded-xl"
                >
                  <div>
                    <div className="font-bold text-[#141824]">{u.name}</div>
                    <div className="text-[11px] text-slate-500">{u.email}</div>
                  </div>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#131722] text-white text-[10px] font-semibold uppercase">
                    {u.role}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <form
            onSubmit={addUser}
            className="pt-4 border-t border-slate-100 space-y-2.5"
          >
            <div className="font-bold text-[#141824]">Add New Login</div>
            <input
              required
              placeholder="Full Name"
              value={newUser.name}
              onChange={(e) => setNewUser({ ...newUser, name: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
            <input
              required
              type="email"
              placeholder="Email"
              value={newUser.email}
              onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                type="password"
                placeholder="Password"
                value={newUser.password}
                onChange={(e) =>
                  setNewUser({ ...newUser, password: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              />
              <select
                value={newUser.role}
                onChange={(e) =>
                  setNewUser({ ...newUser, role: e.target.value })
                }
                className="w-full px-3 py-2 rounded-xl border border-slate-200"
              >
                <option value="staff">Billing Staff</option>
                <option value="owner">Owner</option>
              </select>
            </div>
            <button
              type="submit"
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#131722] text-white font-semibold hover:bg-slate-800"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Create User
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
