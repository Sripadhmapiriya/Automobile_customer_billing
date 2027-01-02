"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Plus,
  Search,
  Wrench,
  MessageCircle,
  Receipt,
  PackagePlus,
  Upload,
  Download,
  CalendarDays,
  Fuel,
  PenTool,
  CheckCircle2,
  X,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ConfirmModal } from "@/components/ConfirmModal";
import { WheelSpinnerSvg } from "@/components/BikeIcons";
import { Toast, ToastState } from "@/components/Toast";
import { SignaturePad } from "@/components/SignaturePad";
import { PhotoUploader } from "@/components/PhotoUploader";
import { buildWhatsAppUrl, formatINR } from "@/lib/format";
import { isValidPhone, isValidVehicleNo } from "@/lib/validation";

interface JobPart {
  id: number;
  part_id: number | null;
  part_name: string;
  qty: number;
  unit_price: number;
  gst_rate: number;
  mechanic_id: number | null;
  mechanic_name: string;
}

interface JobCard {
  id: number;
  job_no: string;
  customer_name: string;
  customer_phone: string;
  vehicle_no: string;
  vehicle_model: string;
  km_reading: number;
  fuel_level?: string;
  intake_checklist?: Record<string, boolean>;
  damage_photos?: string[];
  intake_signature?: string;
  delivery_signature?: string;
  body_damage: string;
  complaint: string;
  approx_quote: number;
  status: "waiting" | "in_progress" | "ready" | "delivered";
  assigned_mechanic_id: number | null;
  mechanic_name: string | null;
  created_at: string;
  parts: JobPart[];
}

interface Appointment {
  id: number;
  customer_name: string;
  customer_phone: string;
  vehicle_no: string;
  vehicle_model: string;
  appointment_date: string;
  time_slot: string;
  service_type: string;
  notes: string;
  status: "scheduled" | "checked_in" | "cancelled";
}

interface Mechanic {
  id: number;
  name: string;
}

interface SparePart {
  id: number;
  name: string;
  sell_price: number;
  gst_rate: number;
  stock_qty: number;
  is_service: boolean;
}

const STATUS_BADGES: Record<string, string> = {
  waiting: "bg-amber-100 text-amber-800",
  in_progress: "bg-blue-100 text-blue-800",
  ready: "bg-emerald-100 text-emerald-800",
  delivered: "bg-slate-200 text-slate-700",
};

const FUEL_LEVELS = ["Empty", "1/4", "Half", "3/4", "Full"];
const CHECKLIST_ITEMS = [
  { key: "helmet", label: "Helmet" },
  { key: "toolkit", label: "Toolkit" },
  { key: "rc_book", label: "RC Book" },
  { key: "mirrors", label: "Mirrors" },
  { key: "first_aid", label: "First Aid" },
];
const TIME_SLOTS = ["09:30 AM", "11:00 AM", "01:00 PM", "03:00 PM", "05:00 PM"];

export default function JobCardsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<"jobs" | "appointments">("jobs");
  const [jobs, setJobs] = useState<JobCard[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [apptDate, setApptDate] = useState(new Date().toISOString().slice(0, 10));
  const [openApptModal, setOpenApptModal] = useState(false);
  const [apptForm, setApptForm] = useState({
    customer_name: "",
    customer_phone: "",
    vehicle_no: "",
    vehicle_model: "",
    appointment_date: new Date().toISOString().slice(0, 10),
    time_slot: "09:30 AM",
    service_type: "General Service",
    notes: "",
  });

  const [mechanics, setMechanics] = useState<Mechanic[]>([]);
  const [partsCatalog, setPartsCatalog] = useState<SparePart[]>([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [search, setSearch] = useState("");
  const [newOpen, setNewOpen] = useState(false);
  const [openImport, setOpenImport] = useState(false);
  const [importResult, setImportResult] = useState<{
    imported: number;
    skipped: number;
    errors: string[];
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [issueJob, setIssueJob] = useState<JobCard | null>(null);
  const [signJob, setSignJob] = useState<JobCard | null>(null);
  const [deliverySig, setDeliverySig] = useState("");
  const [zoomPhoto, setZoomPhoto] = useState<string | null>(null);

  const [form, setForm] = useState({
    customer_name: "",
    customer_phone: "",
    vehicle_no: "",
    vehicle_model: "",
    km_reading: "",
    fuel_level: "Half",
    intake_checklist: {
      helmet: false,
      toolkit: true,
      rc_book: false,
      mirrors: true,
      first_aid: false,
    } as Record<string, boolean>,
    damage_photos: [] as string[],
    intake_signature: "",
    body_damage: "",
    complaint: "",
    approx_quote: "",
    assigned_mechanic_id: "",
  });

  const [partForm, setPartForm] = useState({
    part_id: "",
    qty: "1",
    mechanic_id: "",
    notes: "",
  });
  const [errorMsg, setErrorMsg] = useState("");
  const [loadingJobs, setLoadingJobs] = useState(true);
  const [creatingJob, setCreatingJob] = useState(false);
  const [issuingPart, setIssuingPart] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [page, setPage] = useState(1);
  const [statusConfirm, setStatusConfirm] = useState<{
    job: JobCard;
    status: string;
  } | null>(null);

  const showToast = (message: string, type: "success" | "error" = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const loadData = () => {
    setLoadingJobs(true);
    const params = new URLSearchParams({ status: statusFilter, q: search });
    fetch(`/api/job-cards?${params.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setJobs(d.jobs || []);
        setLoadingJobs(false);
      });
  };

  const loadAppointments = (d = apptDate) => {
    fetch(`/api/appointments?date=${d}`)
      .then((r) => r.json())
      .then((res) => setAppointments(res.appointments || []));
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter, search]);

  useEffect(() => {
    if (activeTab === "appointments") loadAppointments(apptDate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTab, apptDate]);

  useEffect(() => {
    fetch("/api/mechanics")
      .then((r) => r.json())
      .then((d) => setMechanics(d.mechanics || []));
    fetch("/api/parts")
      .then((r) => r.json())
      .then((d) => setPartsCatalog(d.parts || []));
  }, []);

  const downloadSampleJobsCsv = () => {
    const sample = [
      "customer_name,customer_phone,vehicle_no,vehicle_model,km_reading,complaint,body_damage,approx_quote,status,mechanic_name,service_date",
      "Ramesh Babu,9840123456,TN09AB1234,Honda Activa 6G,14500,General service & oil change,Minor scuff on front mudguard,1200,delivered,Ravi Kumar,2026-12-20",
      "Sanjay K,9840654321,TN07CD5678,Bajaj Pulsar 150,22000,Brake pad replacement,None,850,delivered,Karthik S,2026-12-24",
    ].join("\r\n");
    const blob = new Blob([sample], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "motokraft-sample-job-cards.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJobsCsv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    setImportResult(null);
    const csvText = await file.text();
    const res = await fetch("/api/job-cards/import", {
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
    showToast(`Imported ${data.imported} job cards`);
    loadData();
  };

  const handleCreateJob = async (e: React.FormEvent) => {
    e.preventDefault();
    if (creatingJob) return;
    setErrorMsg("");

    if (!isValidPhone(form.customer_phone)) {
      setErrorMsg("Mobile number must be exactly 10 digits.");
      return;
    }
    if (!isValidVehicleNo(form.vehicle_no)) {
      setErrorMsg("Enter a valid vehicle number (e.g. TN09CD4521).");
      return;
    }
    if (Number(form.km_reading || 0) < 0 || Number(form.approx_quote || 0) < 0) {
      setErrorMsg("KM reading and approximate quote cannot be negative.");
      return;
    }

    setCreatingJob(true);
    try {
      const res = await fetch("/api/job-cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not create job card");
        setCreatingJob(false);
        return;
      }
      setCreatingJob(false);
      setNewOpen(false);
      showToast(`Created Job Card ${data.job?.job_no || ""}`);
      setForm({
        customer_name: "",
        customer_phone: "",
        vehicle_no: "",
        vehicle_model: "",
        km_reading: "",
        fuel_level: "Half",
        intake_checklist: {
          helmet: false,
          toolkit: true,
          rc_book: false,
          mirrors: true,
          first_aid: false,
        },
        damage_photos: [],
        intake_signature: "",
        body_damage: "",
        complaint: "",
        approx_quote: "",
        assigned_mechanic_id: "",
      });
      loadData();
    } catch {
      setCreatingJob(false);
      setErrorMsg("Network error. Please try again.");
    }
  };

  const STATUS_ORDER: Record<string, number> = {
    waiting: 0,
    in_progress: 1,
    ready: 2,
    delivered: 3,
  };

  const executeStatusChange = async () => {
    if (!statusConfirm) return;
    const { job, status } = statusConfirm;
    setStatusConfirm(null);
    const res = await fetch(`/api/job-cards/${job.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Cannot change status", "error");
      return;
    }
    showToast(`${job.job_no} marked as ${status.replace("_", " ")}`);
    loadData();
  };

  const handleSaveDeliverySign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signJob) return;
    const res = await fetch(`/api/job-cards/${signJob.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ delivery_signature: deliverySig }),
    });
    if (res.ok) {
      setSignJob(null);
      setDeliverySig("");
      showToast(`Delivery signature saved for ${signJob.job_no}`);
      loadData();
    }
  };

  const handleIssuePart = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueJob || issuingPart) return;
    setErrorMsg("");
    setIssuingPart(true);
    try {
      const res = await fetch(`/api/job-cards/${issueJob.id}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          part_id: Number(partForm.part_id),
          qty: Number(partForm.qty),
          mechanic_id: partForm.mechanic_id
            ? Number(partForm.mechanic_id)
            : issueJob.assigned_mechanic_id,
          notes: partForm.notes,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to issue part");
        setIssuingPart(false);
        return;
      }
      setIssuingPart(false);
      setIssueJob(null);
      showToast(`Part issued to ${issueJob.job_no}`);
      setPartForm({ part_id: "", qty: "1", mechanic_id: "", notes: "" });
      loadData();
    } catch {
      setIssuingPart(false);
      setErrorMsg("Network error. Please try again.");
    }
  };

  const handleCreateAppt = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");
    const res = await fetch("/api/appointments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(apptForm),
    });
    const data = await res.json();
    if (!res.ok) {
      setErrorMsg(data.error || "Booking failed");
      return;
    }
    setOpenApptModal(false);
    showToast(`Slot booked for ${apptForm.vehicle_no}`);
    loadAppointments(apptDate);
  };

  const handleApptAction = async (id: number, action: "check_in" | "cancel") => {
    const res = await fetch("/api/appointments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, action }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || "Action failed", "error");
      return;
    }
    if (action === "check_in") {
      showToast(`Checked in â†’ Created ${data.job?.job_no}`);
      loadData();
    } else {
      showToast("Appointment cancelled");
    }
    loadAppointments(apptDate);
  };

  return (
    <AppShell>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-2xl bg-[#0F1115] text-white flex items-center justify-center shadow-sm">
            <WheelSpinnerSvg className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-[#111318]">
              Service <span className="text-[#7CB338]">Job Cards &amp; Slots</span>
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Intake checklist, fuel level, damage photos, customer signatures, and slot bookings.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeTab === "jobs" ? (
            <>
              <a
                href="/api/reports/export?type=jobs"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-white border border-slate-200 text-[#111318] hover:bg-slate-50"
              >
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </a>
              <button
                onClick={() => {
                  setImportResult(null);
                  setOpenImport(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold bg-[#0F1115] text-white hover:bg-slate-800"
              >
                <Upload className="w-3.5 h-3.5 text-[#95C951]" />
                Import Old Jobs
              </button>
              <button
                data-tour="jc-new-btn"
                onClick={() => {
                  setErrorMsg("");
                  setNewOpen(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#7CB338] hover:bg-[#689A2C] text-white shadow-sm"
              >
                <Plus className="w-4 h-4" />
                New Job Card
              </button>
            </>
          ) : (
            <button
              onClick={() => {
                setErrorMsg("");
                setApptForm({
                  ...apptForm,
                  appointment_date: apptDate,
                });
                setOpenApptModal(true);
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-xs font-semibold bg-[#7CB338] hover:bg-[#689A2C] text-white shadow-sm"
            >
              <Plus className="w-4 h-4" />
              Book Service Slot
            </button>
          )}
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="inline-flex gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/80 mb-5">
        <button
          onClick={() => setActiveTab("jobs")}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition ${
            activeTab === "jobs"
              ? "bg-[#0F1115] text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Wrench className="w-3.5 h-3.5" />
          Job Cards ({jobs.length})
        </button>
        <button
          onClick={() => setActiveTab("appointments")}
          className={`inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition ${
            activeTab === "appointments"
              ? "bg-[#0F1115] text-white"
              : "text-slate-600 hover:bg-slate-100"
          }`}
        >
          <CalendarDays className="w-3.5 h-3.5" />
          Appointment Calendar
        </button>
      </div>

      {/* TAB 1: JOB CARDS */}
      {activeTab === "jobs" && (
        <>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
            <div className="flex flex-wrap gap-1.5 bg-white p-1.5 rounded-2xl border border-slate-200/80">
              {[
                { id: "all", label: "All" },
                { id: "waiting", label: "Waiting" },
                { id: "in_progress", label: "In Progress" },
                { id: "ready", label: "Ready" },
                { id: "delivered", label: "Delivered" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition ${
                    statusFilter === tab.id
                      ? "bg-[#0F1115] text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search vehicle no, phone, job no..."
                className="w-full pl-9 pr-4 py-2 rounded-2xl bg-white border border-slate-200 text-xs focus:outline-none focus:border-[#7CB338]"
              />
            </div>
          </div>

          {loadingJobs ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-56 rounded-3xl bg-white border border-slate-200 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {jobs.slice((page - 1) * 10, page * 10).map((job) => {
                const partsTotal = (job.parts || []).reduce(
                  (sum, p) => sum + Number(p.unit_price) * Number(p.qty),
                  0
                );
                const readyMsg = `Hi ${job.customer_name}, your bike (${job.vehicle_no} - ${job.vehicle_model}) is READY for pickup at Motokraft! Estimated total: ${formatINR(
                  partsTotal || job.approx_quote
                )}.`;
                const checkedItems = CHECKLIST_ITEMS.filter(
                  (c) => job.intake_checklist && job.intake_checklist[c.key]
                );

                return (
                  <div
                    key={job.id}
                    className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-xs flex flex-col justify-between gap-4 card-hover animate-pop"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-[#7CB338]">
                              {job.job_no}
                            </span>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold capitalize ${
                                STATUS_BADGES[job.status] || "bg-slate-100"
                              }`}
                            >
                              {job.status.replace("_", " ")}
                            </span>
                            {job.fuel_level && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-[10px] font-semibold text-slate-600">
                                <Fuel className="w-3 h-3 text-[#7CB338]" />
                                {job.fuel_level}
                              </span>
                            )}
                          </div>
                          <h3 className="text-base font-bold text-[#111318] mt-1.5 flex flex-wrap items-center gap-2">
                            <span className="inline-block px-2.5 py-0.5 rounded-lg bg-amber-300/90 text-[#111318] font-mono text-xs font-extrabold tracking-wider border border-amber-400">
                              {job.vehicle_no}
                            </span>
                            <span className="font-semibold text-slate-600 text-sm">
                              {job.vehicle_model || "Bike"}
                            </span>
                          </h3>
                          <p className="text-xs text-slate-500">
                            {job.customer_name} Â· {job.customer_phone} Â·{" "}
                            {job.km_reading?.toLocaleString("en-IN")} km
                          </p>
                        </div>

                        <select
                          value={job.status}
                          disabled={job.status === "delivered"}
                          onChange={(e) => {
                            if (e.target.value !== job.status) {
                              setStatusConfirm({ job, status: e.target.value });
                            }
                          }}
                          className="text-xs font-semibold bg-[#F4F5F9] border border-slate-200 rounded-xl px-2.5 py-1.5 focus:outline-none disabled:opacity-60"
                        >
                          <option
                            value="waiting"
                            disabled={(STATUS_ORDER[job.status] ?? 0) > 0}
                          >
                            Waiting
                          </option>
                          <option
                            value="in_progress"
                            disabled={(STATUS_ORDER[job.status] ?? 0) > 1}
                          >
                            In Progress
                          </option>
                          <option
                            value="ready"
                            disabled={(STATUS_ORDER[job.status] ?? 0) > 2}
                          >
                            Ready
                          </option>
                          <option value="delivered">Delivered</option>
                        </select>
                      </div>

                      {/* Complaint, Checklist & Signatures */}
                      <div className="mt-3 bg-[#F8F9FC] rounded-2xl p-3 text-xs space-y-1.5">
                        <div>
                          <span className="font-semibold text-slate-700">Complaint: </span>
                          <span className="text-slate-600">{job.complaint}</span>
                        </div>
                        {job.body_damage && (
                          <div>
                            <span className="font-semibold text-slate-700">
                              Damage Note:{" "}
                            </span>
                            <span className="text-slate-500">{job.body_damage}</span>
                          </div>
                        )}
                        {checkedItems.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-0.5">
                            {checkedItems.map((ci) => (
                              <span
                                key={ci.key}
                                className="inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full bg-white border border-slate-200 text-[10px] font-semibold text-slate-600"
                              >
                                <CheckCircle2 className="w-2.5 h-2.5 text-emerald-600" />
                                {ci.label}
                              </span>
                            ))}
                          </div>
                        )}
                        <div className="flex flex-wrap gap-4 pt-1 text-slate-500">
                          <span>
                            Mechanic:{" "}
                            <strong className="text-[#111318]">
                              {job.mechanic_name || "Unassigned"}
                            </strong>
                          </span>
                          <span>
                            Approx Quote:{" "}
                            <strong className="text-[#111318]">
                              {formatINR(job.approx_quote)}
                            </strong>
                          </span>
                          {(job.intake_signature || job.delivery_signature) && (
                            <span className="text-emerald-700 font-semibold">
                              âœ“ Signed
                              {job.delivery_signature ? " (Intake + Delivery)" : " (Intake)"}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Damage Photos Thumbnails */}
                      {job.damage_photos && job.damage_photos.length > 0 && (
                        <div className="mt-2.5 flex items-center gap-2 overflow-x-auto pb-1">
                          {job.damage_photos.map((src, i) => (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              key={i}
                              src={src}
                              alt="Before service"
                              onClick={() => setZoomPhoto(src)}
                              className="w-14 h-11 rounded-xl object-cover border border-slate-200 cursor-pointer hover:opacity-85 shrink-0"
                            />
                          ))}
                        </div>
                      )}

                      {/* Issued Parts */}
                      <div className="mt-3">
                        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-1.5">
                          Issued Spare Parts &amp; Labour ({job.parts?.length || 0})
                        </div>
                        {job.parts && job.parts.length > 0 ? (
                          <div className="space-y-1 max-h-24 overflow-y-auto pr-1">
                            {job.parts.map((p) => (
                              <div
                                key={p.id}
                                className="flex items-center justify-between text-xs bg-slate-50 px-2.5 py-1.5 rounded-xl"
                              >
                                <span className="text-slate-700 truncate pr-2">
                                  {p.qty}x {p.part_name}{" "}
                                  <span className="text-[11px] text-slate-400">
                                    (by {p.mechanic_name || "Shop"})
                                  </span>
                                </span>
                                <span className="font-semibold text-[#111318] shrink-0">
                                  {formatINR(Number(p.unit_price) * Number(p.qty))}
                                </span>
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-xs text-slate-400">No parts issued yet.</p>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    {job.status !== "delivered" && (
                      <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <button
                            data-tour="jc-issue-btn"
                            onClick={() => {
                              setErrorMsg("");
                              setIssueJob(job);
                              setPartForm({
                                part_id: partsCatalog[0]?.id
                                  ? String(partsCatalog[0].id)
                                  : "",
                                qty: "1",
                                mechanic_id: job.assigned_mechanic_id
                                  ? String(job.assigned_mechanic_id)
                                  : mechanics[0]?.id
                                  ? String(mechanics[0].id)
                                  : "",
                                notes: "",
                              });
                            }}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-[#0F1115] text-white hover:bg-slate-800 transition"
                          >
                            <PackagePlus className="w-3.5 h-3.5 text-[#95C951]" />
                            Issue Part
                          </button>

                          <button
                            onClick={() => {
                              setDeliverySig(job.delivery_signature || "");
                              setSignJob(job);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-2 rounded-xl text-xs font-semibold bg-slate-100 text-slate-700 hover:bg-slate-200"
                            title="Customer Delivery Signature"
                          >
                            <PenTool className="w-3.5 h-3.5" />
                            Sign
                          </button>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          {job.approx_quote > 0 && job.status === "waiting" && (
                            <a
                              href={buildWhatsAppUrl(
                                job.customer_phone,
                                `Hi ${job.customer_name}, approximate service estimate for your ${
                                  job.vehicle_model || "bike"
                                } (${job.vehicle_no}) at Motokraft is ${formatINR(
                                  job.approx_quote
                                )}. Please confirm to start work.`
                              )}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 px-3 py-2 rounded-xl text-xs font-semibold bg-amber-50 text-amber-800 hover:bg-amber-100 transition"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                              Quote
                            </a>
                          )}
                          <a
                            href={buildWhatsAppUrl(job.customer_phone, readyMsg)}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition"
                          >
                            <MessageCircle className="w-3.5 h-3.5" />
                            Bike Ready
                          </a>

                          <button
                            disabled={!job.parts || job.parts.length === 0}
                            title={
                              !job.parts || job.parts.length === 0
                                ? "Issue at least 1 spare part or labour before billing"
                                : "Generate GST Bill"
                            }
                            onClick={() => router.push(`/billing?jobCardId=${job.id}`)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold bg-[#7CB338] text-white hover:bg-[#689A2C] transition disabled:opacity-45 disabled:cursor-not-allowed"
                          >
                            <Receipt className="w-3.5 h-3.5" />
                            Generate Bill
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}

              {jobs.length === 0 && (
                <div className="col-span-full bg-white rounded-3xl p-10 text-center border border-slate-200">
                  <Wrench className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-sm font-semibold text-slate-600">
                    No job cards found
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Click &quot;New Job Card&quot; to check in a bike.
                  </p>
                </div>
              )}
            </div>
          )}

          {jobs.length > 10 && (
            <div className="flex items-center justify-between mt-4 text-xs">
              <span className="text-slate-500">
                Page {page} of {Math.ceil(jobs.length / 10)}
              </span>
              <div className="flex gap-2">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 disabled:opacity-40"
                >
                  Prev
                </button>
                <button
                  disabled={page >= Math.ceil(jobs.length / 10)}
                  onClick={() => setPage((p) => p + 1)}
                  className="px-3 py-1.5 rounded-xl bg-white border border-slate-200 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: SERVICE SLOT / APPOINTMENT CALENDAR */}
      {activeTab === "appointments" && (
        <div className="space-y-5">
          <div className="bg-white rounded-3xl p-5 border border-slate-200/80 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <label className="text-xs font-bold text-slate-600">
                Select Date:
              </label>
              <input
                type="date"
                value={apptDate}
                onChange={(e) => setApptDate(e.target.value)}
                className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-semibold"
              />
            </div>
            <div className="text-xs font-semibold text-slate-600">
              Booked for {apptDate}:{" "}
              <span className="text-[#7CB338] font-bold">
                {appointments.filter((a) => a.status === "scheduled").length} scheduled
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {appointments.map((ap) => (
              <div
                key={ap.id}
                className="bg-white rounded-3xl p-5 border border-slate-200/80 flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-1 rounded-full bg-[#0F1115] text-white text-[11px] font-bold">
                      {ap.time_slot}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                        ap.status === "checked_in"
                          ? "bg-emerald-100 text-emerald-700"
                          : ap.status === "cancelled"
                          ? "bg-rose-100 text-rose-700"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {ap.status.replace("_", " ")}
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-amber-300 font-mono text-xs font-extrabold">
                      {ap.vehicle_no}
                    </span>
                    <span className="text-xs font-semibold text-slate-600">
                      {ap.vehicle_model}
                    </span>
                  </div>
                  <div className="text-xs font-bold text-[#111318] mt-1">
                    {ap.customer_name} Â· {ap.customer_phone}
                  </div>
                  <div className="text-[11px] text-slate-500 mt-1">
                    {ap.service_type} {ap.notes ? `Â· ${ap.notes}` : ""}
                  </div>
                </div>

                {ap.status === "scheduled" && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      onClick={() => handleApptAction(ap.id, "cancel")}
                      className="px-3 py-1.5 rounded-xl bg-rose-50 text-rose-600 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleApptAction(ap.id, "check_in")}
                      className="px-3.5 py-1.5 rounded-xl bg-[#7CB338] text-white text-xs font-semibold"
                    >
                      Check-In â†’ Job Card
                    </button>
                  </div>
                )}
              </div>
            ))}
            {appointments.length === 0 && (
              <div className="col-span-full bg-white rounded-3xl p-10 text-center border border-slate-200 text-xs text-slate-500">
                No service slots booked for {apptDate}. Click &quot;Book Service Slot&quot; to schedule one.
              </div>
            )}
          </div>
        </div>
      )}

      {/* New Job Card Modal (with Fuel Level, Checklist, Damage Photos, Intake Signature) */}
      {newOpen && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-xl w-full p-5 shadow-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="text-base font-bold text-[#111318]">New Job Card</h3>
              <button
                onClick={() => setNewOpen(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleCreateJob} className="space-y-3 text-xs overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Customer Name *
                  </label>
                  <input
                    required
                    value={form.customer_name}
                    onChange={(e) =>
                      setForm({ ...form, customer_name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Mobile Number *
                  </label>
                  <input
                    required
                    maxLength={10}
                    placeholder="10-digit mobile"
                    value={form.customer_phone}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        customer_phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Vehicle No *
                  </label>
                  <input
                    required
                    placeholder="TN09CD4521"
                    value={form.vehicle_no}
                    onChange={(e) =>
                      setForm({ ...form, vehicle_no: e.target.value.toUpperCase() })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Bike Model
                  </label>
                  <input
                    placeholder="e.g. Honda Activa 6G"
                    value={form.vehicle_model}
                    onChange={(e) =>
                      setForm({ ...form, vehicle_model: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    KM Reading
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.km_reading}
                    onChange={(e) =>
                      setForm({ ...form, km_reading: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Approx Quote (â‚¹)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={form.approx_quote}
                    onChange={(e) =>
                      setForm({ ...form, approx_quote: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Mechanic
                  </label>
                  <select
                    value={form.assigned_mechanic_id}
                    onChange={(e) =>
                      setForm({ ...form, assigned_mechanic_id: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    <option value="">Select</option>
                    {mechanics.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Fuel Level */}
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Fuel Level
                </label>
                <div className="grid grid-cols-5 gap-1.5">
                  {FUEL_LEVELS.map((fl) => (
                    <button
                      key={fl}
                      type="button"
                      onClick={() => setForm({ ...form, fuel_level: fl })}
                      className={`py-1.5 rounded-xl font-semibold border transition ${
                        form.fuel_level === fl
                          ? "bg-[#0F1115] text-white border-[#0F1115]"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {fl}
                    </button>
                  ))}
                </div>
              </div>

              {/* Intake Checklist */}
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Intake Checklist (Items Left with Bike)
                </label>
                <div className="flex flex-wrap gap-2">
                  {CHECKLIST_ITEMS.map((ci) => (
                    <label
                      key={ci.key}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(form.intake_checklist[ci.key])}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            intake_checklist: {
                              ...form.intake_checklist,
                              [ci.key]: e.target.checked,
                            },
                          })
                        }
                        className="accent-[#7CB338]"
                      />
                      <span>{ci.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Complaint / Service Request *
                </label>
                <textarea
                  required
                  rows={2}
                  value={form.complaint}
                  onChange={(e) => setForm({ ...form, complaint: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Existing Body Damage Notes
                </label>
                <input
                  placeholder="e.g. Scratch on right mirror"
                  value={form.body_damage}
                  onChange={(e) =>
                    setForm({ ...form, body_damage: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>

              {/* Before-Service Damage Photos */}
              <PhotoUploader
                photos={form.damage_photos}
                onChange={(photos) => setForm({ ...form, damage_photos: photos })}
              />

              {/* Customer Intake Signature */}
              <SignaturePad
                label="Customer Intake Signature"
                value={form.intake_signature}
                onChange={(sig) => setForm({ ...form, intake_signature: sig })}
              />

              {errorMsg && <p className="text-red-600 font-medium">{errorMsg}</p>}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setNewOpen(false)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingJob}
                  className="px-5 py-2 rounded-xl font-semibold bg-[#7CB338] text-white hover:bg-[#689A2C] disabled:opacity-60"
                >
                  {creatingJob ? "Creating..." : "Create Job Card"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delivery Signature Modal */}
      {signJob && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-[#111318]">
                  Customer Delivery Signature
                </h3>
                <p className="text-xs text-slate-500">
                  {signJob.job_no} Â· {signJob.vehicle_no}
                </p>
              </div>
              <button
                onClick={() => setSignJob(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveDeliverySign} className="space-y-3">
              <SignaturePad
                label="Sign below to confirm bike pickup"
                value={deliverySig}
                onChange={setDeliverySig}
              />
              <div className="flex justify-end gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSignJob(null)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-semibold bg-[#7CB338] text-white"
                >
                  Save Signature
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Book Service Slot Modal */}
      {openApptModal && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-md w-full p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="text-base font-bold text-[#111318]">
                Book Service Slot
              </h3>
              <button
                onClick={() => setOpenApptModal(false)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleCreateAppt} className="space-y-3 text-xs overflow-y-auto pr-1">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Customer Name *
                  </label>
                  <input
                    required
                    value={apptForm.customer_name}
                    onChange={(e) =>
                      setApptForm({ ...apptForm, customer_name: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    10-Digit Mobile *
                  </label>
                  <input
                    required
                    maxLength={10}
                    value={apptForm.customer_phone}
                    onChange={(e) =>
                      setApptForm({
                        ...apptForm,
                        customer_phone: e.target.value.replace(/\D/g, "").slice(0, 10),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Vehicle No *
                  </label>
                  <input
                    required
                    value={apptForm.vehicle_no}
                    onChange={(e) =>
                      setApptForm({
                        ...apptForm,
                        vehicle_no: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 uppercase"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Bike Model
                  </label>
                  <input
                    value={apptForm.vehicle_model}
                    onChange={(e) =>
                      setApptForm({ ...apptForm, vehicle_model: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={apptForm.appointment_date}
                    onChange={(e) =>
                      setApptForm({ ...apptForm, appointment_date: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Time Slot *
                  </label>
                  <select
                    value={apptForm.time_slot}
                    onChange={(e) =>
                      setApptForm({ ...apptForm, time_slot: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  >
                    {TIME_SLOTS.map((ts) => (
                      <option key={ts} value={ts}>
                        {ts}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Service Type
                </label>
                <input
                  value={apptForm.service_type}
                  onChange={(e) =>
                    setApptForm({ ...apptForm, service_type: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              {errorMsg && <p className="text-rose-600 font-semibold">{errorMsg}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setOpenApptModal(false)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl font-semibold bg-[#7CB338] text-white"
                >
                  Confirm Slot
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Photo Lightbox */}
      {zoomPhoto && (
        <div
          onClick={() => setZoomPhoto(null)}
          className="fixed inset-0 z-[100] bg-slate-950/85 flex items-center justify-center p-4 cursor-pointer"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={zoomPhoto}
            alt="Zoomed damage"
            className="max-w-full max-h-[85vh] rounded-2xl shadow-2xl"
          />
        </div>
      )}

      {/* Issue Part Modal */}
      {issueJob && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="text-base font-bold text-[#111318]">
                  Issue Part / Labour
                </h3>
                <p className="text-xs text-slate-500">
                  {issueJob.job_no} Â· {issueJob.vehicle_no}
                </p>
              </div>
              <button
                onClick={() => setIssueJob(null)}
                className="p-1.5 rounded-xl hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleIssuePart} className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Mechanic Requesting Part *
                </label>
                <select
                  required
                  value={partForm.mechanic_id}
                  onChange={(e) =>
                    setPartForm({ ...partForm, mechanic_id: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                >
                  <option value="">Select Mechanic</option>
                  {mechanics.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">
                  Spare Part / Labour *
                </label>
                <select
                  required
                  value={partForm.part_id}
                  onChange={(e) =>
                    setPartForm({ ...partForm, part_id: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                >
                  {partsCatalog.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} â€” {formatINR(p.sell_price)} (GST {p.gst_rate}%)
                      {!p.is_service ? ` Â· Stock: ${p.stock_qty}` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={partForm.qty}
                    onChange={(e) =>
                      setPartForm({ ...partForm, qty: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-600 block mb-1">
                    Notes
                  </label>
                  <input
                    placeholder="Optional"
                    value={partForm.notes}
                    onChange={(e) =>
                      setPartForm({ ...partForm, notes: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>

              {errorMsg && <p className="text-red-600 font-medium">{errorMsg}</p>}

              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIssueJob(null)}
                  className="px-4 py-2 rounded-xl font-semibold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={issuingPart}
                  className="px-5 py-2 rounded-xl font-semibold bg-[#7CB338] text-white hover:bg-[#689A2C] disabled:opacity-60"
                >
                  {issuingPart ? "Adding..." : "Add & Deduct Stock"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Previous Job Cards Modal */}
      {openImport && (
        <div className="fixed inset-0 z-[90] bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-3">
          <div className="bg-white rounded-3xl max-w-lg w-full p-5 shadow-2xl max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between mb-3 shrink-0">
              <h3 className="text-base font-bold text-[#111318]">
                Import Previous Job Cards (CSV)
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
                Upload past service records from Excel/CSV so customer service history is available right away.
              </p>
              <div className="bg-[#F8F9FC] rounded-2xl p-3.5 border border-slate-200 space-y-2">
                <div className="font-bold text-[#111318]">Expected CSV Columns:</div>
                <code className="block text-[10px] text-slate-600 break-all">
                  customer_name, customer_phone, vehicle_no, vehicle_model, km_reading, complaint, body_damage, approx_quote, status, mechanic_name, service_date
                </code>
                <button
                  type="button"
                  onClick={downloadSampleJobsCsv}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0F1115] text-white font-semibold hover:bg-slate-800"
                >
                  <Download className="w-3.5 h-3.5 text-[#95C951]" />
                  Download Sample CSV Format
                </button>
              </div>
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-[#7CB338] rounded-2xl p-5 cursor-pointer transition">
                <Upload className="w-6 h-6 text-[#7CB338] mb-1.5" />
                <span className="font-semibold text-[#111318]">
                  {importing ? "Importing job cards..." : "Click to select .CSV file"}
                </span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  disabled={importing}
                  onChange={handleImportJobsCsv}
                  className="hidden"
                />
              </label>
              {importResult && (
                <div className="bg-slate-50 rounded-2xl p-3 border border-slate-200 space-y-1">
                  <div className="font-bold text-emerald-700">
                    Imported: {importResult.imported} Â· Skipped: {importResult.skipped}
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
        open={Boolean(statusConfirm)}
        title="Update Job Status?"
        message={`Change ${statusConfirm?.job.job_no || ""} status to "${(
          statusConfirm?.status || ""
        )
          .replace("_", " ")
          .toUpperCase()}"?`}
        confirmLabel="Update Status"
        onConfirm={executeStatusChange}
        onCancel={() => setStatusConfirm(null)}
      />

      <Toast toast={toast} onClose={() => setToast(null)} />
    </AppShell>
  );
}
