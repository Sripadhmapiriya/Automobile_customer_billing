"use client";

import React, { useEffect, useState } from "react";
import {
  Save,
  UserPlus,
  CheckCircle2,
  Upload,
  RotateCcw,
  Eye,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { MotokraftLogo } from "@/components/MotokraftLogo";

interface SettingsData {
  shop_name: string;
  tagline: string;
  address: string;
  phone: string;
  gstin: string;
  invoice_footer: string;
  logo_url: string;
}

interface StaffUser {
  id: number;
  name: string;
  email: string;
  role: string;
  active: boolean;
}

export default function SettingsPage() {
  const [settings, setSettings] = useState<SettingsData>({
    shop_name: "Motokraft",
    tagline: "Bike Service Centre & Genuine Spares",
    address: "",
    phone: "",
    gstin: "",
    invoice_footer: "",
    logo_url: "",
  });
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [savedMsg, setSavedMsg] = useState("");
  const [previewMode, setPreviewMode] = useState<"a4" | "thermal">("a4");
  const [confirmAction, setConfirmAction] = useState<{
    title: string;
    message: string;
    danger?: boolean;
    onConfirm: () => void;
  } | null>(null);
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
        if (d.settings) {
          setSettings({
            shop_name: d.settings.shop_name || "Motokraft",
            tagline: d.settings.tagline || "",
            address: d.settings.address || "",
            phone: d.settings.phone || "",
            gstin: d.settings.gstin || "",
            invoice_footer: d.settings.invoice_footer || "",
            logo_url: d.settings.logo_url || "",
          });
        }
        if (d.users) setUsers(d.users);
      });
  };

  useEffect(() => {
    load();
  }, []);

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setSettings((prev) => ({ ...prev, logo_url: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const saveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await fetch("/api/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(settings),
    });
    if (res.ok) {
      setSavedMsg("Shop & Bill Settings saved!");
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

  const toggleUserActive = (u: StaffUser) => {
    setConfirmAction({
      title: `${u.active ? "Disable" : "Enable"} User?`,
      message: `${u.active ? "Disable" : "Enable"} login access for ${u.name} (${u.email})?`,
      onConfirm: async () => {
        setConfirmAction(null);
        const res = await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: u.id, active: !u.active }),
        });
        if (res.ok) load();
      },
    });
  };

  const toggleUserRole = (u: StaffUser) => {
    const nextRole = u.role === "owner" ? "staff" : "owner";
    setConfirmAction({
      title: "Change User Role?",
      message: `Change ${u.name}'s role to ${nextRole.toUpperCase()}?`,
      onConfirm: async () => {
        setConfirmAction(null);
        const res = await fetch("/api/settings", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: u.id, role: nextRole }),
        });
        if (res.ok) load();
      },
    });
  };

  const deleteUser = (u: StaffUser) => {
    setConfirmAction({
      title: "Delete User?",
      message: `Permanently delete user ${u.name} (${u.email})?`,
      danger: true,
      onConfirm: async () => {
        setConfirmAction(null);
        const res = await fetch(`/api/settings?userId=${u.id}`, { method: "DELETE" });
        if (res.ok) load();
      },
    });
  };

  return (
    <AppShell>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#111318]">
          Shop &amp; Bill <span className="text-[#7CB338]">Customization</span>
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Customize your bill logo, shop name, address, GSTIN, and preview how your A4 or 80mm thermal bill looks live.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 mb-6">
        {/* Left: Shop & Logo Form */}
        <form
          onSubmit={saveSettings}
          className="lg:col-span-6 bg-white rounded-3xl p-6 border border-slate-200/80 space-y-4 text-xs"
        >
          <h2 className="text-sm font-bold text-[#111318]">
            Bill Logo &amp; Shop Details
          </h2>

          {/* Logo Upload */}
          <div className="bg-[#F8F9FC] rounded-2xl p-4 border border-slate-200/70 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {settings.logo_url ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={settings.logo_url}
                  alt="Custom Bill Logo"
                  className="w-12 h-12 rounded-xl object-contain bg-white border border-slate-200 p-1"
                />
              ) : (
                <MotokraftLogo size={42} showText={false} lightText={false} />
              )}
              <div>
                <div className="font-bold text-[#111318]">Invoice Logo</div>
                <div className="text-[11px] text-slate-500">
                  PNG, JPG, or SVG (shown on printed bills)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F1115] text-white font-semibold cursor-pointer hover:bg-slate-800">
                <Upload className="w-3.5 h-3.5 text-[#95C951]" />
                Upload Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleLogoUpload}
                  className="hidden"
                />
              </label>
              {settings.logo_url && (
                <button
                  type="button"
                  onClick={() => setSettings({ ...settings, logo_url: "" })}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
                  title="Reset to default logo"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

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
                Tagline
              </label>
              <input
                value={settings.tagline}
                onChange={(e) =>
                  setSettings({ ...settings, tagline: e.target.value })
                }
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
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
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#7CB338] text-white font-semibold hover:bg-[#689A2C]"
            >
              <Save className="w-4 h-4" />
              Save Settings
            </button>
          </div>
        </form>

        {/* Right: Live Bill Preview */}
        <div className="lg:col-span-6 bg-[#111318] rounded-3xl p-5 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2 text-white text-sm font-bold">
              <Eye className="w-4 h-4 text-[#7CB338]" />
              Live Bill Preview
            </div>
            <div className="inline-flex bg-white/10 p-1 rounded-full">
              <button
                type="button"
                onClick={() => setPreviewMode("a4")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                  previewMode === "a4"
                    ? "bg-[#7CB338] text-white"
                    : "text-slate-300"
                }`}
              >
                A4 / A5
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode("thermal")}
                className={`px-3 py-1 rounded-full text-[11px] font-semibold transition ${
                  previewMode === "thermal"
                    ? "bg-[#7CB338] text-white"
                    : "text-slate-300"
                }`}
              >
                80mm Thermal
              </button>
            </div>
          </div>

          <div className="flex-1 flex items-start justify-center overflow-auto py-2">
            <div
              className={`bg-white text-[#111318] shadow-xl transition-all ${
                previewMode === "thermal"
                  ? "w-[290px] p-4 font-mono text-[10px] rounded-xl"
                  : "w-full p-6 text-xs rounded-2xl"
              }`}
            >
              {/* Preview Header */}
              <div
                className={`flex ${
                  previewMode === "thermal"
                    ? "flex-col items-center text-center border-b border-dashed border-slate-300 pb-3"
                    : "justify-between items-start border-b border-slate-200 pb-4"
                }`}
              >
                <div
                  className={
                    previewMode === "thermal"
                      ? "flex flex-col items-center"
                      : ""
                  }
                >
                  <div className="flex items-center gap-2.5">
                    {settings.logo_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={settings.logo_url}
                        alt="Logo"
                        className="w-9 h-9 object-contain rounded-lg"
                      />
                    ) : (
                      <MotokraftLogo
                        size={previewMode === "thermal" ? 26 : 34}
                        showText={false}
                        lightText={false}
                      />
                    )}
                    <div className="text-left">
                      <div className="font-extrabold text-sm leading-tight">
                        {settings.shop_name || "Motokraft"}
                      </div>
                      {settings.tagline && (
                        <div className="text-[10px] text-slate-500">
                          {settings.tagline}
                        </div>
                      )}
                    </div>
                  </div>
                  <p className="text-slate-500 mt-1.5">{settings.address}</p>
                  <p className="text-slate-500">
                    {settings.phone}
                    {settings.gstin ? ` Â· GSTIN: ${settings.gstin}` : ""}
                  </p>
                </div>

                <div className={previewMode === "thermal" ? "mt-2" : "text-right"}>
                  <div className="font-bold uppercase">Tax Invoice</div>
                  <div className="font-semibold text-[#7CB338]">
                    MK-2027-0001
                  </div>
                </div>
              </div>

              {/* Sample Line Items */}
              <div className="py-3 space-y-1.5 border-b border-dashed border-slate-200">
                <div className="flex justify-between">
                  <span>1x Motul 10W30 Engine Oil (18%)</span>
                  <span className="font-semibold">â‚¹495.60</span>
                </div>
                <div className="flex justify-between">
                  <span>1x General Service Labour (18%)</span>
                  <span className="font-semibold">â‚¹531.00</span>
                </div>
              </div>

              <div className="pt-2.5 flex justify-between font-bold text-sm">
                <span>Grand Total (UPI)</span>
                <span>â‚¹1,026.60</span>
              </div>

              <div className="mt-4 pt-2 border-t border-slate-100 text-center text-[10px] text-slate-500">
                {settings.invoice_footer || "Thank you for visiting!"}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* User Management */}
      <div className="bg-white rounded-3xl p-6 border border-slate-200/80 grid md:grid-cols-2 gap-6 text-xs">
        <div>
          <h2 className="text-sm font-bold text-[#111318] mb-3">
            Staff &amp; Owner Accounts
          </h2>
          <div className="space-y-2">
            {users.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 bg-[#F4F5F9] px-3.5 py-2.5 rounded-xl"
              >
                <div>
                  <div className="font-bold text-[#111318]">
                    {u.name}{" "}
                    {!u.active && (
                      <span className="text-[10px] text-rose-600">(Disabled)</span>
                    )}
                  </div>
                  <div className="text-[11px] text-slate-500">{u.email}</div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => toggleUserRole(u)}
                    className="px-2.5 py-1 rounded-full bg-[#0F1115] text-white text-[10px] font-semibold uppercase hover:bg-slate-800"
                    title="Click to switch role"
                  >
                    {u.role}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleUserActive(u)}
                    className="px-2 py-1 rounded-lg bg-white border border-slate-200 text-[10px] font-semibold text-slate-700"
                  >
                    {u.active ? "Disable" : "Enable"}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteUser(u)}
                    className="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 text-[10px] font-semibold"
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <form onSubmit={addUser} className="space-y-2.5">
          <div className="font-bold text-[#111318] text-sm">Add New Login</div>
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
              onChange={(e) => setNewUser({ ...newUser, role: e.target.value })}
              className="w-full px-3 py-2 rounded-xl border border-slate-200"
            >
              <option value="staff">Billing Staff</option>
              <option value="owner">Owner</option>
            </select>
          </div>
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 rounded-xl bg-[#0F1115] text-white font-semibold hover:bg-slate-800"
          >
            <UserPlus className="w-3.5 h-3.5" />
            Create User
          </button>
        </form>
      </div>
      <ConfirmModal
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ""}
        message={confirmAction?.message || ""}
        danger={confirmAction?.danger}
        onConfirm={() => confirmAction?.onConfirm()}
        onCancel={() => setConfirmAction(null)}
      />
    </AppShell>
  );
}
