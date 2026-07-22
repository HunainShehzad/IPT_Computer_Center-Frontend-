"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  DollarSign, CheckCircle, XCircle, Users, Search,
  Pencil, Calendar, X, Loader2
} from "lucide-react";
import Swal from "sweetalert2";
import { fetchTeachers, fetchTeacherSalaries, upsertTeacherSalary } from "@/lib/api";

// ─── Constants ───────────────────────────────────────────────────────────────

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
].map((label, i) => ({ value: i + 1, label }));

const YEARS = ["2024", "2025", "2026", "2027"];

// ─── Helpers ─────────────────────────────────────────────────────────────────

function toMonthLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleString("en-US", {
    month: "short", year: "numeric",
  });
}

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d).toLocaleDateString("en-PK", {
    day: "numeric", month: "short", year: "numeric",
  });
}

// Today's date as YYYY-MM-DD for the date input's max attribute
function todayISO() {
  return new Date().toISOString().split("T")[0];
}

// ─── Salary Modal ─────────────────────────────────────────────────────────────
// Handles both "Set" (new) and "Edit" (existing) salary records.
// Auto-fills salary from teacher.monthlySalary when opening for a new record.

function SalaryModal({ teacher, existing, monthLabel, onClose, onSaved }) {
  const { data: session } = useSession();
  const token = session?.accessToken;

  // Salary amount: prefer existing record → fallback to teacher's fixed salary
  const [salary,   setSalary]   = useState(
    existing?.monthlySalary != null
      ? String(existing.monthlySalary)
      : teacher.monthlySalary
        ? String(teacher.monthlySalary)
        : ""
  );
  const [status,   setStatus]   = useState(existing?.status   ?? "Unpaid");
  const [note,     setNote]     = useState(existing?.note     ?? "");
  // paidDate: pre-fill from existing record if present; else today when Paid is selected
  const [paidDate, setPaidDate] = useState(
    existing?.paidDate
      ? new Date(existing.paidDate).toISOString().split("T")[0]
      : ""
  );
  const [saving, setSaving] = useState(false);

  // When status switches to Paid and no date is set, default to today
  const handleStatusChange = (val) => {
    setStatus(val);
    if (val === "Paid" && !paidDate) {
      setPaidDate(todayISO());
    }
    if (val === "Unpaid") {
      setPaidDate("");
    }
  };

  // Close on Escape
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    const amount = Number(salary);
    if (!salary || isNaN(amount) || amount < 0) {
      return Swal.fire({
        icon: "warning", title: "Invalid Salary",
        text: "Please enter a valid salary amount.",
        confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9",
      });
    }
    if (status === "Paid" && !paidDate) {
      return Swal.fire({
        icon: "warning", title: "Paid Date Required",
        text: "Please select the date when salary was paid.",
        confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9",
      });
    }
    setSaving(true);
    try {
      await upsertTeacherSalary(
        {
          teacherId:     teacher._id,
          month:         monthLabel,
          monthlySalary: amount,
          status,
          note,
          paidDate:      status === "Paid" ? paidDate : null,
        },
        token
      );
      onClose();
      onSaved();
      Swal.fire({
        icon: "success", title: "Salary Saved!",
        timer: 1800, timerProgressBar: true, showConfirmButton: false,
        background: "#1e293b", color: "#f1f5f9",
      });
    } catch (err) {
      Swal.fire({
        icon: "error", title: "Failed", text: err.message,
        confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9",
      });
    }
    setSaving(false);
  };

  return (
    <div
      className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50"
      onClick={onClose}
    >
      <div
        className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 w-full max-w-sm rounded-2xl shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-zinc-800">
          <div>
            <h2 className="font-bold text-base flex items-center gap-2">
              <DollarSign size={16} className="text-emerald-500" />
              {existing ? "Edit Salary" : "Set Salary"}
            </h2>
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5">
              {teacher.name} — {monthLabel}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-red-500 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <form id="salary-form" onSubmit={handleSubmit} className="px-5 py-4 space-y-4">

          {/* Salary amount — pre-filled from teacher's fixed salary */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
              Monthly Salary (Rs.) <span className="text-red-400">*</span>
            </label>
            <input
              type="number"
              min="0"
              value={salary}
              onChange={(e) => setSalary(e.target.value)}
              placeholder="e.g. 25000"
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            {/* Show hint if value was auto-filled from teacher record */}
            {!existing && teacher.monthlySalary > 0 && (
              <p className="text-[10px] text-emerald-600 dark:text-emerald-400 mt-0.5">
                Auto-filled from teacher's fixed salary — edit if needed
              </p>
            )}
          </div>

          {/* Payment status */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
              Payment Status
            </label>
            <div className="grid grid-cols-2 gap-2">
              {["Unpaid", "Paid"].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => handleStatusChange(s)}
                  className={`py-2 rounded-lg text-sm font-semibold border transition-colors ${
                    status === s
                      ? s === "Paid"
                        ? "bg-emerald-600 text-white border-emerald-600"
                        : "bg-red-500 text-white border-red-500"
                      : "border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400 hover:border-slate-400"
                  }`}
                >
                  {s === "Paid"
                    ? <span className="flex items-center justify-center gap-1.5"><CheckCircle size={13} /> Paid</span>
                    : <span className="flex items-center justify-center gap-1.5"><XCircle size={13} /> Unpaid</span>
                  }
                </button>
              ))}
            </div>
          </div>

          {/* Paid date — only visible when status is Paid */}
          {status === "Paid" && (
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
                <span className="flex items-center gap-1.5">
                  <Calendar size={11} /> Salary Paid Date <span className="text-red-400">*</span>
                </span>
              </label>
              <input
                type="date"
                value={paidDate}
                onChange={(e) => setPaidDate(e.target.value)}
                max={todayISO()}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          )}

          {/* Note */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
              Note <span className="normal-case text-slate-300 dark:text-zinc-600">(optional)</span>
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Advance paid, partial, etc."
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>
        </form>

        {/* Footer */}
        <div className="px-5 pb-5 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm font-semibold text-slate-500 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="salary-form"
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-lg text-sm font-semibold transition-colors"
          >
            {saving ? <Loader2 size={13} className="animate-spin" /> : <DollarSign size={13} />}
            {saving ? "Saving…" : "Save Salary"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function TeacherSalaryPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const now   = new Date();

  const [teachers,  setTeachers]  = useState([]);
  const [salaries,  setSalaries]  = useState([]);
  const [selMonth,  setSelMonth]  = useState(now.getMonth() + 1);
  const [selYear,   setSelYear]   = useState(now.getFullYear());
  const [loading,   setLoading]   = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  // Modal state — null = closed; { teacher, existing|null } = open
  const [modalData, setModalData] = useState(null);

  useEffect(() => {
    if (!token) return;
    fetchTeachers(token).then(setTeachers).catch(console.error);
  }, [token]);

  const monthLabel = toMonthLabel(selYear, selMonth);

  const handleLoad = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await fetchTeacherSalaries({ month: monthLabel }, token);
      setSalaries(Array.isArray(data) ? data : []);
      setHasLoaded(true);
    } catch (err) {
      Swal.fire({
        icon: "error", title: "Error", text: err.message,
        confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9",
      });
    }
    setLoading(false);
  }, [token, monthLabel]);

  // Merge teachers with salary records for the selected month
  const rows = teachers.map((t) => {
    const sal = salaries.find(
      (s) => String(s.teacherId?._id || s.teacherId) === String(t._id)
    );
    return { teacher: t, salary: sal || null };
  });

  // Summary counts
  const paidCount    = rows.filter((r) => r.salary?.status === "Paid").length;
  const unpaidCount  = rows.filter((r) => !r.salary || r.salary.status === "Unpaid").length;
  const totalPaid    = rows.reduce((s, r) => r.salary?.status === "Paid"   ? s + (r.salary.monthlySalary || 0) : s, 0);
  const totalPending = rows.reduce((s, r) => r.salary?.status === "Unpaid" ? s + (r.salary.monthlySalary || 0) : s, 0);

  return (
    <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50">

      {/* ── Salary modal ── */}
      {modalData && (
        <SalaryModal
          teacher={modalData.teacher}
          existing={modalData.existing}
          monthLabel={monthLabel}
          onClose={() => setModalData(null)}
          onSaved={handleLoad}
        />
      )}

      {/* Header */}
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <DollarSign size={22} className="text-emerald-500" /> Teacher Salary
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Set and manage monthly salary payments for each teacher.
        </p>
      </div>

      {/* Month / Year selector */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-wrap gap-4 items-end">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Month</label>
            <select
              value={selMonth}
              onChange={(e) => setSelMonth(Number(e.target.value))}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Year</label>
            <select
              value={selYear}
              onChange={(e) => setSelYear(Number(e.target.value))}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            >
              {YEARS.map((y) => <option key={y} value={Number(y)}>{y}</option>)}
            </select>
          </div>
          <button
            onClick={handleLoad}
            disabled={loading}
            className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow transition-colors"
          >
            {loading
              ? <Loader2 size={15} className="animate-spin" />
              : <Search size={15} />}
            {loading ? "Loading…" : "Load Salaries"}
          </button>
        </div>
      </div>

      {/* Summary cards */}
      {hasLoaded && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            { label: "Total Teachers", value: teachers.length,                              icon: Users,       color: "blue"    },
            { label: "Paid",           value: paidCount,                                    icon: CheckCircle, color: "green"   },
            { label: "Unpaid",         value: unpaidCount,                                  icon: XCircle,     color: "red"     },
            { label: "Disbursed",      value: `Rs.${totalPaid.toLocaleString()}`,           icon: DollarSign,  color: "emerald" },
          ].map(({ label, value, icon: Icon, color }) => {
            const bg  = { blue:"bg-blue-100 dark:bg-blue-500/15", green:"bg-green-100 dark:bg-green-500/15", red:"bg-red-100 dark:bg-red-500/15", emerald:"bg-emerald-100 dark:bg-emerald-500/15" }[color];
            const txt = { blue:"text-blue-600 dark:text-blue-400", green:"text-green-600 dark:text-green-400", red:"text-red-500 dark:text-red-400", emerald:"text-emerald-600 dark:text-emerald-400" }[color];
            return (
              <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
                <div className={`p-2 rounded-xl ${bg}`}><Icon size={18} className={txt} /></div>
                <div>
                  <p className="text-xs text-slate-400 uppercase tracking-wide">{label}</p>
                  <p className={`text-xl font-bold ${txt}`}>{value}</p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Salary table */}
      {hasLoaded && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-x-auto">
          {/* Table header bar */}
          <div className="px-5 py-3 bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-700 dark:text-zinc-200">
              Salary Sheet — {monthLabel}
            </span>
            <div className="flex gap-3 text-xs">
              <span className="text-emerald-600 dark:text-emerald-400 font-semibold">
                Paid: Rs.{totalPaid.toLocaleString()}
              </span>
              <span className="text-red-500 dark:text-red-400 font-semibold">
                Pending: Rs.{totalPending.toLocaleString()}
              </span>
            </div>
          </div>

          <table className="w-full text-left border-collapse text-sm min-w-[780px]">
            <thead>
              <tr className="bg-slate-50/50 dark:bg-zinc-900/30 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase text-slate-400 tracking-wider">
                <th className="p-4">#</th>
                <th className="p-4">Teacher</th>
                <th className="p-4">Department</th>
                <th className="p-4 text-center">Monthly Salary</th>
                <th className="p-4 text-center">Status</th>
                <th className="p-4 text-center">Paid Date</th>
                <th className="p-4">Note</th>
                <th className="p-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-slate-400 dark:text-zinc-500">
                    No teachers found.
                  </td>
                </tr>
              ) : rows.map(({ teacher, salary }, idx) => {
                const isPaid = salary?.status === "Paid";
                return (
                  <tr
                    key={teacher._id}
                    className={`transition-colors ${
                      isPaid
                        ? "hover:bg-green-50/30 dark:hover:bg-green-500/5"
                        : "hover:bg-slate-50/50 dark:hover:bg-zinc-800/30"
                    }`}
                  >
                    <td className="p-4 text-slate-400 font-medium">{idx + 1}</td>

                    <td className="p-4">
                      <div className="font-semibold text-slate-800 dark:text-zinc-100">
                        {teacher.name}
                      </div>
                      <div className="text-xs text-slate-400 dark:text-zinc-500">
                        {teacher.email}
                      </div>
                    </td>

                    <td className="p-4 text-xs text-slate-500 dark:text-zinc-400">
                      {teacher.department}
                    </td>

                    <td className="p-4 text-center font-semibold">
                      {salary
                        ? `Rs.${salary.monthlySalary.toLocaleString()}`
                        : teacher.monthlySalary
                          ? <span className="text-slate-400 dark:text-zinc-500">Rs.{Number(teacher.monthlySalary).toLocaleString()} <span className="text-[10px] font-normal">(default)</span></span>
                          : <span className="text-slate-300 dark:text-zinc-600">—</span>
                      }
                    </td>

                    <td className="p-4 text-center">
                      {salary ? (
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border ${
                          isPaid
                            ? "border-green-200 dark:border-green-500/20 bg-green-100 dark:bg-green-500/10 text-green-700 dark:text-green-400"
                            : "border-red-200 dark:border-red-500/20 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"
                        }`}>
                          {isPaid ? <CheckCircle size={11} /> : <XCircle size={11} />}
                          {salary.status}
                        </span>
                      ) : (
                        <span className="text-xs text-slate-300 dark:text-zinc-600">Not set</span>
                      )}
                    </td>

                    {/* Paid Date column */}
                    <td className="p-4 text-center text-xs">
                      {isPaid && salary?.paidDate ? (
                        <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400 font-semibold">
                          <Calendar size={11} />
                          {fmtDate(salary.paidDate)}
                        </span>
                      ) : (
                        <span className="text-slate-300 dark:text-zinc-600">—</span>
                      )}
                    </td>

                    <td className="p-4 text-xs text-slate-400 dark:text-zinc-500 max-w-[140px] truncate">
                      {salary?.note || "—"}
                    </td>

                    <td className="p-4 text-center">
                      <button
                        onClick={() => setModalData({ teacher, existing: salary })}
                        className="inline-flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 border border-blue-200 dark:border-blue-500/20 font-semibold transition-colors"
                      >
                        <Pencil size={11} /> {salary ? "Edit" : "Set"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Empty state */}
      {!hasLoaded && (
        <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
          <DollarSign size={40} className="mx-auto mb-3 text-emerald-400 opacity-60" />
          <p className="font-semibold text-sm">Select a month and year, then click Load Salaries</p>
        </div>
      )}
    </div>
  );
}
