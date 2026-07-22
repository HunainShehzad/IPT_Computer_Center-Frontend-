"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { CalendarDays, CheckCircle, XCircle, Coffee, Search } from "lucide-react";
import Swal from "sweetalert2";
import { fetchTeacherAttendance, submitTeacherAttendance, fetchTeacherAttendanceReport } from "@/lib/api";

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
].map((label, i) => ({ value: i + 1, label }));
const YEARS = ["2024","2025","2026","2027"];

function pad(n) { return String(n).padStart(2, "0"); }
function lastDay(year, month) { return new Date(year, month, 0).getDate(); }

export default function MyAttendancePage() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const now = new Date();
  const today = now.toISOString().split("T")[0];

  // ── Mark attendance tab ──
  const [markDate, setMarkDate]     = useState(today);
  const [markStatus, setMarkStatus] = useState("");
  const [markNote, setMarkNote]     = useState("");
  const [existing, setExisting]     = useState(null);
  const [marking, setMarking]       = useState(false);
  const [loadingMark, setLoadingMark] = useState(false);

  // ── Report tab ──
  const [tab, setTab]             = useState("mark");
  const [repMonth, setRepMonth]   = useState(now.getMonth() + 1);
  const [repYear, setRepYear]     = useState(now.getFullYear());
  const [repRecords, setRepRecords] = useState([]);
  const [repSummary, setRepSummary] = useState(null);
  const [repLoaded, setRepLoaded]   = useState(false);
  const [repLoading, setRepLoading] = useState(false);

  // Load existing record for the selected mark date
  useEffect(() => {
    if (!token || !markDate) return;
    setLoadingMark(true);
    fetchTeacherAttendance({ date: markDate }, token)
      .then((records) => {
        const rec = Array.isArray(records) ? records[0] : null;
        setExisting(rec || null);
        setMarkStatus(rec?.status || "");
        setMarkNote(rec?.note || "");
      })
      .catch(console.error)
      .finally(() => setLoadingMark(false));
  }, [token, markDate]);

  const handleMark = async (e) => {
    e.preventDefault();
    if (!markStatus) {
      Swal.fire({ icon: "warning", title: "Select Status", text: "Please select Present, Absent, or Leave.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    setMarking(true);
    try {
      await submitTeacherAttendance({ date: markDate, status: markStatus, note: markNote }, token);
      setExisting({ status: markStatus, note: markNote });
      Swal.fire({
        icon: "success",
        title: "Attendance Marked!",
        html: `<span style="color:#94a3b8;">Your attendance for <strong style="color:#f1f5f9;">${markDate}</strong> has been recorded as <strong style="color:#60a5fa;">${markStatus}</strong>.</span>`,
        timer: 2000, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9",
      });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setMarking(false);
  };

  const loadReport = async () => {
    setRepLoading(true);
    try {
      const from = `${repYear}-${pad(repMonth)}-01`;
      const to   = `${repYear}-${pad(repMonth)}-${pad(lastDay(repYear, repMonth))}`;
      const data = await fetchTeacherAttendanceReport({ from, to }, token);
      const records = Array.isArray(data.records) ? data.records : [];
      setRepRecords(records);
      // Build summary from records
      const present = records.filter((r) => r.status === "Present").length;
      const absent  = records.filter((r) => r.status === "Absent").length;
      const leave   = records.filter((r) => r.status === "Leave").length;
      setRepSummary({ present, absent, leave, total: records.length });
      setRepLoaded(true);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setRepLoading(false);
  };

  const statusIcon = (s) =>
    s === "Present" ? <CheckCircle size={13} /> : s === "Absent" ? <XCircle size={13} /> : <Coffee size={13} />;

  const statusBadge = (s) =>
    s === "Present"
      ? "bg-green-100 dark:bg-green-500/15 border-green-200 dark:border-green-500/20 text-green-700 dark:text-green-400"
      : s === "Absent"
      ? "bg-red-100 dark:bg-red-500/15 border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400"
      : "bg-amber-100 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/20 text-amber-600 dark:text-amber-400";

  const repMonthLabel = new Date(repYear, repMonth - 1, 1).toLocaleString("en-US", { month: "long", year: "numeric" });

  return (
    <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50 max-w-3xl mx-auto">
      {/* Header */}
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <CalendarDays size={22} className="text-amber-500" /> My Attendance
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Mark your daily attendance and view your monthly report.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-zinc-800">
        {[
          { key: "mark",   label: "Mark Attendance" },
          { key: "report", label: "My Report"        },
        ].map(({ key, label }) => (
          <button key={key} onClick={() => setTab(key)}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors ${
              tab === key
                ? "bg-white dark:bg-zinc-900 border border-b-0 border-slate-200 dark:border-zinc-700 text-amber-600 dark:text-amber-400"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-zinc-300"
            }`}>
            {label}
          </button>
        ))}
      </div>

      {/* ── MARK TAB ── */}
      {tab === "mark" && (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-5">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Date</label>
            <input type="date" value={markDate} onChange={(e) => setMarkDate(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-500" />
          </div>

          {/* Existing record badge */}
          {!loadingMark && existing && (
            <div className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold border ${statusBadge(existing.status)}`}>
              {statusIcon(existing.status)}
              Already marked: {existing.status}
              {existing.note ? ` — ${existing.note}` : ""}
            </div>
          )}

          <form onSubmit={handleMark} className="space-y-5">
            {/* Status selector */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2">Status</label>
              <div className="flex gap-3 flex-wrap">
                {[
                  { val: "Present", color: "green" },
                  { val: "Absent",  color: "red"   },
                  { val: "Leave",   color: "amber"  },
                ].map(({ val, color }) => (
                  <button key={val} type="button" onClick={() => setMarkStatus(val)}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-xl border-2 text-sm font-bold transition-all ${
                      markStatus === val
                        ? color === "green"
                          ? "border-green-500 bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-400 shadow-sm"
                          : color === "red"
                          ? "border-red-500 bg-red-100 dark:bg-red-500/20 text-red-600 dark:text-red-400 shadow-sm"
                          : "border-amber-500 bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-400 shadow-sm"
                        : "border-slate-200 dark:border-zinc-700 text-slate-400 hover:border-slate-300 dark:hover:border-zinc-600"
                    }`}>
                    {statusIcon(val)} {val}
                  </button>
                ))}
              </div>
            </div>

            {/* Note */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Note (optional)</label>
              <input type="text" value={markNote} onChange={(e) => setMarkNote(e.target.value)}
                placeholder="e.g. Medical leave, arrived late…"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-amber-500" />
            </div>

            <button type="submit" disabled={marking || !markStatus}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white font-bold text-sm rounded-xl transition-colors shadow">
              {marking ? "Saving…" : existing ? "Update Attendance" : "Mark Attendance"}
            </button>
          </form>
        </div>
      )}

      {/* ── REPORT TAB ── */}
      {tab === "report" && (
        <div className="space-y-6">
          {/* Filters */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex flex-wrap gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Month</label>
              <select value={repMonth} onChange={(e) => setRepMonth(Number(e.target.value))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-500">
                {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Year</label>
              <select value={repYear} onChange={(e) => setRepYear(Number(e.target.value))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-500">
                {YEARS.map((y) => <option key={y} value={Number(y)}>{y}</option>)}
              </select>
            </div>
            <button onClick={loadReport} disabled={repLoading}
              className="flex items-center gap-2 px-5 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow transition-colors">
              <Search size={15} /> {repLoading ? "Loading…" : "View Report"}
            </button>
          </div>

          {/* Summary cards */}
          {repLoaded && repSummary && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: "Total Days",  value: repSummary.total,   color: "slate" },
                { label: "Present",     value: repSummary.present, color: "green" },
                { label: "Absent",      value: repSummary.absent,  color: "red"   },
                { label: "Leave",       value: repSummary.leave,   color: "amber" },
              ].map(({ label, value, color }) => (
                <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm text-center">
                  <p className={`text-2xl font-bold ${color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-500 dark:text-red-400" : color === "amber" ? "text-amber-500 dark:text-amber-400" : "text-slate-700 dark:text-zinc-200"}`}>{value}</p>
                  <p className="text-xs text-slate-400 uppercase tracking-wide mt-0.5">{label}</p>
                </div>
              ))}
            </div>
          )}

          {/* Attendance percentage bar */}
          {repLoaded && repSummary && repSummary.total > 0 && (
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
              <div className="flex justify-between items-center mb-2">
                <span className="text-sm font-semibold text-slate-700 dark:text-zinc-200">Attendance Rate — {repMonthLabel}</span>
                <span className="text-sm font-bold text-amber-600 dark:text-amber-400">
                  {Math.round((repSummary.present / repSummary.total) * 100)}%
                </span>
              </div>
              <div className="w-full bg-slate-100 dark:bg-zinc-800 rounded-full h-2.5">
                <div
                  className="bg-amber-500 h-2.5 rounded-full transition-all"
                  style={{ width: `${Math.round((repSummary.present / repSummary.total) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {/* Records table */}
          {repLoaded && repRecords.length > 0 && (
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
              <div className="px-5 py-3 bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800">
                <span className="text-sm font-bold text-slate-700 dark:text-zinc-200">Records — {repMonthLabel}</span>
              </div>
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50/50 dark:bg-zinc-900/30 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase text-slate-400 tracking-wider">
                    <th className="p-4">#</th>
                    <th className="p-4">Date</th>
                    <th className="p-4 text-center">Status</th>
                    <th className="p-4">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {repRecords.map((r, i) => (
                    <tr key={r._id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                      <td className="p-4 text-slate-400 font-medium">{i + 1}</td>
                      <td className="p-4 font-mono text-sm text-slate-700 dark:text-zinc-200">{r.date}</td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border ${statusBadge(r.status)}`}>
                          {statusIcon(r.status)} {r.status}
                        </span>
                      </td>
                      <td className="p-4 text-xs text-slate-400">{r.note || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {repLoaded && repRecords.length === 0 && (
            <div className="text-center py-16 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
              No attendance records found for {repMonthLabel}.
            </div>
          )}

          {!repLoaded && (
            <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
              <CalendarDays size={40} className="mx-auto mb-3 text-amber-400 opacity-60" />
              <p className="font-semibold text-sm">Select a month and click View Report</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
