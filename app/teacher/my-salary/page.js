"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { DollarSign, CheckCircle, XCircle, Search } from "lucide-react";
import Swal from "sweetalert2";
import { fetchTeacherSalaries } from "@/lib/api";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
].map((label, i) => ({ value: i + 1, label }));
const YEARS = ["2024","2025","2026","2027"];

function toMonthLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
}

export default function MySalaryPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const now = new Date();

  const [selMonth, setSelMonth] = useState(now.getMonth() + 1);
  const [selYear,  setSelYear]  = useState(now.getFullYear());
  const [records,  setRecords]  = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [hasLoaded, setHasLoaded] = useState(false);

  // Auto-load current month on mount
  useEffect(() => {
    if (token) load(now.getMonth() + 1, now.getFullYear());
  }, [token]);

  const load = async (month = selMonth, year = selYear) => {
    setLoading(true);
    try {
      const data = await fetchTeacherSalaries({}, token);
      setRecords(Array.isArray(data) ? data : []);
      setHasLoaded(true);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message,
        confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  const filtered = records.filter((r) => r.month === toMonthLabel(selYear, selMonth));
  const current  = filtered[0] || null;
  const isPaid   = current?.status === "Paid";

  const totalEarned = records
    .filter((r) => r.status === "Paid")
    .reduce((sum, r) => sum + (r.monthlySalary || 0), 0);

  return (
    <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50 max-w-2xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <DollarSign size={22} className="text-emerald-500" /> My Salary
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          View your monthly salary details.
        </p>
      </div>

      {/* Month/Year selector */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex flex-wrap gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Month</label>
          <select value={selMonth} onChange={(e) => setSelMonth(Number(e.target.value))}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500">
            {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Year</label>
          <select value={selYear} onChange={(e) => setSelYear(Number(e.target.value))}
            className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-emerald-500">
            {YEARS.map((y) => <option key={y} value={Number(y)}>{y}</option>)}
          </select>
        </div>
        <button onClick={() => load()} disabled={loading}
          className="flex items-center gap-2 px-5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow transition-colors">
          <Search size={15} /> {loading ? "Loading…" : "Check"}
        </button>
      </div>

      {/* Selected month salary card */}
      {hasLoaded && (
        <div className={`rounded-2xl border-2 p-6 shadow-sm ${isPaid ? "border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-500/10" : current ? "border-red-200 dark:border-red-500/30 bg-red-50 dark:bg-red-500/10" : "border-slate-200 dark:border-zinc-700 bg-white dark:bg-zinc-900"}`}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-0.5">
                {toMonthLabel(selYear, selMonth)}
              </p>
              <p className="text-3xl font-bold text-slate-800 dark:text-zinc-100">
                {current ? `Rs. ${current.monthlySalary.toLocaleString()}` : "Not set yet"}
              </p>
            </div>
            {current && (
              <span className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border ${isPaid ? "border-emerald-300 dark:border-emerald-500/30 bg-emerald-100 dark:bg-emerald-500/20 text-emerald-700 dark:text-emerald-400" : "border-red-200 dark:border-red-500/20 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"}`}>
                {isPaid ? <CheckCircle size={14} /> : <XCircle size={14} />}
                {current.status}
              </span>
            )}
          </div>
          {current?.note && (
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-2 border-t border-slate-200 dark:border-zinc-700 pt-3">
              📝 {current.note}
            </p>
          )}
          {!current && (
            <p className="text-sm text-slate-400 dark:text-zinc-500">
              No salary has been configured for this month yet. Please contact the admin.
            </p>
          )}
        </div>
      )}

      {/* Lifetime earnings summary */}
      {hasLoaded && records.length > 0 && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-4">All Salary Records</p>
          <div className="flex gap-4 flex-wrap mb-5">
            <div className="flex-1 text-center p-3 rounded-xl bg-emerald-50 dark:bg-emerald-500/10">
              <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400">Rs. {totalEarned.toLocaleString()}</p>
              <p className="text-xs text-slate-400 mt-0.5">Total Received</p>
            </div>
            <div className="flex-1 text-center p-3 rounded-xl bg-slate-50 dark:bg-zinc-800">
              <p className="text-xl font-bold text-slate-700 dark:text-zinc-200">{records.length}</p>
              <p className="text-xs text-slate-400 mt-0.5">Months on Record</p>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-100 dark:border-zinc-800 text-xs font-bold uppercase text-slate-400 tracking-wider">
                  <th className="pb-2 pr-4">Month</th>
                  <th className="pb-2 pr-4 text-right">Amount</th>
                  <th className="pb-2 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {records.map((r) => (
                  <tr key={r._id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                    <td className="py-3 pr-4 font-medium text-slate-700 dark:text-zinc-200">{r.month}</td>
                    <td className="py-3 pr-4 text-right font-semibold">Rs. {(r.monthlySalary || 0).toLocaleString()}</td>
                    <td className="py-3 text-center">
                      <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${r.status === "Paid" ? "border-emerald-200 dark:border-emerald-500/20 bg-emerald-100 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400" : "border-red-200 dark:border-red-500/20 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"}`}>
                        {r.status === "Paid" ? <CheckCircle size={10} /> : <XCircle size={10} />} {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!hasLoaded && (
        <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
          <DollarSign size={40} className="mx-auto mb-3 text-emerald-400 opacity-60" />
          <p className="font-semibold text-sm">Select a month and click Check</p>
        </div>
      )}
    </div>
  );
}
