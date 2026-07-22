"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  CalendarDays, Users, CheckCircle, XCircle, Search,
  Coffee, MoonStar, AlertCircle
} from "lucide-react";
import Swal from "sweetalert2";
import {
  fetchTeachers, fetchTeacherAttendance,
  submitTeacherAttendance, fetchTeacherAttendanceReport
} from "@/lib/api";

// ─── Constants ────────────────────────────────────────────────────────────────

const MONTHS = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
].map((label, i) => ({ value: i + 1, label }));

const YEARS = ["2024", "2025", "2026", "2027"];

const DAY_NAMES = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function pad(n) { return String(n).padStart(2, "0"); }

function lastDayOf(year, month) {
  return new Date(year, month, 0).getDate();
}

/** Returns true if a "YYYY-MM-DD" string falls on a Sunday (UTC-safe). */
function isSunday(dateStr) {
  return new Date(dateStr).getUTCDay() === 0;
}

/** Returns true if a JS Date object is a Sunday. */
function dateIsSunday(d) {
  return d.getDay() === 0;
}

/** Format "YYYY-MM-DD" → "15 Jul" */
function fmtShortDate(dateStr) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-PK", { day: "numeric", month: "short", timeZone: "UTC" });
}

/** Count Sundays in a given year+month (1-based). */
function countSundaysInMonth(year, month) {
  const days = lastDayOf(year, month);
  let count  = 0;
  for (let d = 1; d <= days; d++) {
    if (new Date(year, month - 1, d).getDay() === 0) count++;
  }
  return count;
}

/** Build array of all date strings "YYYY-MM-DD" for a given year+month. */
function buildMonthDays(year, month) {
  const days  = lastDayOf(year, month);
  const dates = [];
  for (let d = 1; d <= days; d++) {
    dates.push(`${year}-${pad(month)}-${pad(d)}`);
  }
  return dates;
}

// ─── Style helpers ────────────────────────────────────────────────────────────

const statusBg = (s) =>
  s === "Present" ? "bg-green-100 dark:bg-green-500/15 border-green-200 dark:border-green-500/20 text-green-700 dark:text-green-400"
  : s === "Absent" ? "bg-red-100 dark:bg-red-500/15 border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400"
  : s === "Leave"  ? "bg-amber-100 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/20 text-amber-600 dark:text-amber-400"
  : "bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-400";

const statusColor = (s) =>
  s === "Present" ? "text-green-600 dark:text-green-400"
  : s === "Absent" ? "text-red-500 dark:text-red-400"
  : s === "Leave"  ? "text-amber-500 dark:text-amber-400"
  : "text-slate-400 dark:text-zinc-500";

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function TeacherAttendancePage() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const now   = new Date();

  const [tab,      setTab]      = useState("daily");
  const [teachers, setTeachers] = useState([]);

  // ── Daily tab ──
  const [dailyDate,    setDailyDate]    = useState(now.toISOString().split("T")[0]);
  const [dailyRecords, setDailyRecords] = useState([]);
  const [dailyLoaded,  setDailyLoaded]  = useState(false);
  const [dailyLoading, setDailyLoading] = useState(false);

  // ── Report tab ──
  const [repTeacher,  setRepTeacher]  = useState("");
  const [repMonth,    setRepMonth]    = useState(now.getMonth() + 1);
  const [repYear,     setRepYear]     = useState(now.getFullYear());
  const [repRecords,  setRepRecords]  = useState([]);
  const [repSummary,  setRepSummary]  = useState([]);
  const [repSundays,  setRepSundays]  = useState(0);
  const [repLoaded,   setRepLoaded]   = useState(false);
  const [repLoading,  setRepLoading]  = useState(false);

  useEffect(() => {
    if (!token) return;
    fetchTeachers(token).then(setTeachers).catch(console.error);
  }, [token]);

  // ── Derived: is today's selected date a Sunday? ──
  const selectedDateIsSunday = isSunday(dailyDate);

  // ── Load daily attendance ──
  const loadDaily = useCallback(async () => {
    setDailyLoading(true);
    try {
      const data = await fetchTeacherAttendance({ date: dailyDate }, token);
      setDailyRecords(Array.isArray(data) ? data : []);
      setDailyLoaded(true);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message,
        confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setDailyLoading(false);
  }, [dailyDate, token]);

  // ── Load monthly report ──
  const loadReport = useCallback(async () => {
    setRepLoading(true);
    try {
      const from = `${repYear}-${pad(repMonth)}-01`;
      const to   = `${repYear}-${pad(repMonth)}-${pad(lastDayOf(repYear, repMonth))}`;
      const data = await fetchTeacherAttendanceReport(
        { from, to, teacherId: repTeacher || undefined }, token
      );
      setRepRecords(Array.isArray(data.records) ? data.records : []);
      setRepSummary(Array.isArray(data.summary) ? data.summary : []);
      setRepSundays(data.sundayCount ?? countSundaysInMonth(repYear, repMonth));
      setRepLoaded(true);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message,
        confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setRepLoading(false);
  }, [repYear, repMonth, repTeacher, token]);

  // ── Mark attendance (daily) ──
  const handleMark = async (teacherId, status) => {
    try {
      await submitTeacherAttendance({ date: dailyDate, teacherId, status }, token);
      await loadDaily();
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message,
        confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
  };

  const getStatus = (teacherId) =>
    dailyRecords.find(
      (r) => String(r.teacherId?._id || r.teacherId) === String(teacherId)
    )?.status ?? null;

  const presentCount   = teachers.filter((t) => getStatus(t._id) === "Present").length;
  const absentCount    = teachers.filter((t) => getStatus(t._id) === "Absent").length;
  const leaveCount     = teachers.filter((t) => getStatus(t._id) === "Leave").length;
  const notMarkedCount = teachers.length - presentCount - absentCount - leaveCount;

  const repMonthLabel  = new Date(repYear, repMonth - 1, 1)
    .toLocaleString("en-US", { month: "long", year: "numeric" });
  const workingDays    = lastDayOf(repYear, repMonth) - countSundaysInMonth(repYear, repMonth);

  return (
    <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50">

      {/* Header */}
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <CalendarDays size={22} className="text-indigo-500" /> Teacher Attendance
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Mark and view daily attendance. Sundays are weekly off.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-slate-200 dark:border-zinc-800">
        {["daily", "report"].map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-semibold rounded-t-lg transition-colors ${
              tab === t
                ? "bg-white dark:bg-zinc-900 border border-b-0 border-slate-200 dark:border-zinc-700 text-indigo-600 dark:text-indigo-400"
                : "text-slate-500 hover:text-slate-700 dark:hover:text-zinc-300"
            }`}>
            {t === "daily" ? "Daily View" : "Monthly Report"}
          </button>
        ))}
      </div>

      {/* ════════════════════════════════════════════
          DAILY VIEW
      ════════════════════════════════════════════ */}
      {tab === "daily" && (
        <div className="space-y-6">

          {/* Date picker row */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex flex-wrap gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Date
              </label>
              <input
                type="date"
                value={dailyDate}
                onChange={(e) => { setDailyDate(e.target.value); setDailyLoaded(false); }}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <button
              onClick={loadDaily}
              disabled={dailyLoading}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow transition-colors"
            >
              <Search size={15} /> {dailyLoading ? "Loading…" : "Load"}
            </button>
          </div>

          {/* ── Sunday Off Banner ── */}
          {selectedDateIsSunday && (
            <div className="flex items-center gap-4 p-5 bg-violet-50 dark:bg-violet-500/10 border border-violet-200 dark:border-violet-500/25 rounded-2xl">
              <div className="p-3 rounded-xl bg-violet-100 dark:bg-violet-500/20 shrink-0">
                <MoonStar size={22} className="text-violet-600 dark:text-violet-400" />
              </div>
              <div>
                <p className="font-bold text-violet-700 dark:text-violet-300 text-base">
                  Sunday — Weekly Off
                </p>
                <p className="text-sm text-violet-500 dark:text-violet-400 mt-0.5">
                  {new Date(dailyDate).toLocaleDateString("en-PK", {
                    weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC"
                  })} is a weekly holiday. Attendance cannot be marked on Sundays.
                </p>
              </div>
            </div>
          )}

          {/* Daily table — shown only after load AND not Sunday */}
          {dailyLoaded && !selectedDateIsSunday && (
            <>
              {/* Summary badges */}
              <div className="flex flex-wrap gap-3">
                {[
                  { label: "Present",    count: presentCount,   color: "green"  },
                  { label: "Absent",     count: absentCount,    color: "red"    },
                  { label: "Leave",      count: leaveCount,     color: "amber"  },
                  { label: "Not Marked", count: notMarkedCount, color: "slate"  },
                ].map(({ label, count, color }) => (
                  <span key={label} className={`text-xs font-semibold px-3 py-1.5 rounded-full border ${
                    color === "green"  ? "bg-green-100 dark:bg-green-500/15 border-green-200 dark:border-green-500/20 text-green-700 dark:text-green-400"
                    : color === "red"  ? "bg-red-100 dark:bg-red-500/15 border-red-200 dark:border-red-500/20 text-red-600 dark:text-red-400"
                    : color === "amber"? "bg-amber-100 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/20 text-amber-600 dark:text-amber-400"
                    : "bg-slate-100 dark:bg-zinc-800 border-slate-200 dark:border-zinc-700 text-slate-500"
                  }`}>● {label}: {count}</span>
                ))}
              </div>

              {/* Attendance table */}
              <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
                <table className="w-full text-left border-collapse text-sm">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-xs font-bold uppercase text-slate-400 tracking-wider">
                      <th className="p-4">#</th>
                      <th className="p-4">Teacher</th>
                      <th className="p-4">Department</th>
                      <th className="p-4 text-center">Status</th>
                      <th className="p-4 text-center">Mark</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {teachers.map((t, i) => {
                      const st = getStatus(t._id);
                      return (
                        <tr key={t._id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                          <td className="p-4 text-slate-400 font-medium">{i + 1}</td>
                          <td className="p-4">
                            <div className="font-semibold text-slate-800 dark:text-zinc-100">{t.name}</div>
                            <div className="text-xs text-slate-400">{t.email}</div>
                          </td>
                          <td className="p-4 text-xs text-slate-500 dark:text-zinc-400">{t.department}</td>
                          <td className="p-4 text-center">
                            {st ? (
                              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border ${statusBg(st)}`}>
                                {st === "Present" ? <CheckCircle size={11}/> : st === "Absent" ? <XCircle size={11}/> : <Coffee size={11}/>}
                                {st}
                              </span>
                            ) : (
                              <span className="text-xs text-slate-300 dark:text-zinc-600">—</span>
                            )}
                          </td>
                          <td className="p-4 text-center">
                            <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-700 p-0.5 bg-slate-100 dark:bg-zinc-950 gap-0.5">
                              {["Present", "Absent", "Leave"].map((s) => (
                                <button key={s} onClick={() => handleMark(t._id, s)}
                                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                                    st === s
                                      ? `bg-white dark:bg-zinc-800 shadow-sm ${statusColor(s)}`
                                      : "text-slate-400 dark:text-zinc-500 hover:text-slate-600"
                                  }`}>
                                  {s === "Present" ? "P" : s === "Absent" ? "A" : "L"}
                                </button>
                              ))}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )}

          {/* Sunday loaded state: show teachers as Off */}
          {dailyLoaded && selectedDateIsSunday && (
            <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-xs font-bold uppercase text-slate-400 tracking-wider">
                    <th className="p-4">#</th>
                    <th className="p-4">Teacher</th>
                    <th className="p-4">Department</th>
                    <th className="p-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {teachers.map((t, i) => (
                    <tr key={t._id} className="bg-violet-50/40 dark:bg-violet-500/5">
                      <td className="p-4 text-slate-400 font-medium">{i + 1}</td>
                      <td className="p-4">
                        <div className="font-semibold text-slate-700 dark:text-zinc-200">{t.name}</div>
                        <div className="text-xs text-slate-400">{t.email}</div>
                      </td>
                      <td className="p-4 text-xs text-slate-500 dark:text-zinc-400">{t.department}</td>
                      <td className="p-4 text-center">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-xl text-xs font-bold border bg-violet-100 dark:bg-violet-500/15 border-violet-200 dark:border-violet-500/20 text-violet-700 dark:text-violet-400">
                          <MoonStar size={11}/> Sunday Off
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!dailyLoaded && (
            <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
              <CalendarDays size={40} className="mx-auto mb-3 text-indigo-400 opacity-60" />
              <p className="font-semibold text-sm">Select a date and click Load</p>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════
          MONTHLY REPORT
      ════════════════════════════════════════════ */}
      {tab === "report" && (
        <div className="space-y-6">

          {/* Filters */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex flex-wrap gap-4 items-end">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Teacher</label>
              <select value={repTeacher} onChange={(e) => setRepTeacher(e.target.value)}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                <option value="">All Teachers</option>
                {teachers.map((t) => <option key={t._id} value={t._id}>{t.name}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Month</label>
              <select value={repMonth} onChange={(e) => setRepMonth(Number(e.target.value))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Year</label>
              <select value={repYear} onChange={(e) => setRepYear(Number(e.target.value))}
                className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-indigo-500">
                {YEARS.map((y) => <option key={y} value={Number(y)}>{y}</option>)}
              </select>
            </div>
            <button onClick={loadReport} disabled={repLoading}
              className="flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow transition-colors">
              <Search size={15} /> {repLoading ? "Loading…" : "Generate Report"}
            </button>
          </div>

          {/* ── Task 4: Summary cards with Working Days + Sundays Off ── */}
          {repLoaded && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                {
                  label: "Total Days",
                  value: lastDayOf(repYear, repMonth),
                  icon: CalendarDays,
                  color: "indigo",
                },
                {
                  label: "Working Days",
                  value: workingDays,
                  icon: CheckCircle,
                  color: "blue",
                  sub: "Sundays excluded",
                },
                {
                  label: "Sundays Off",
                  value: repSundays || countSundaysInMonth(repYear, repMonth),
                  icon: MoonStar,
                  color: "violet",
                  sub: "Weekly holiday",
                },
                {
                  label: "Teachers",
                  value: repSummary.length || teachers.length,
                  icon: Users,
                  color: "slate",
                },
              ].map(({ label, value, icon: Icon, color, sub }) => {
                const bg  = { indigo:"bg-indigo-100 dark:bg-indigo-500/15", blue:"bg-blue-100 dark:bg-blue-500/15", violet:"bg-violet-100 dark:bg-violet-500/15", slate:"bg-slate-100 dark:bg-zinc-800" }[color];
                const txt = { indigo:"text-indigo-600 dark:text-indigo-400", blue:"text-blue-600 dark:text-blue-400", violet:"text-violet-600 dark:text-violet-400", slate:"text-slate-500 dark:text-zinc-400" }[color];
                return (
                  <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
                    <div className={`p-2.5 rounded-xl ${bg} shrink-0`}><Icon size={17} className={txt} /></div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">{label}</p>
                      <p className={`text-2xl font-bold tabular-nums ${txt}`}>{value}</p>
                      {sub && <p className="text-[10px] text-slate-400 dark:text-zinc-500">{sub}</p>}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Task 2: Per-teacher summary cards ── */}
          {repLoaded && repSummary.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {repSummary.map((s) => {
                const attendanceRate = s.total > 0
                  ? Math.round((s.present / s.total) * 100)
                  : 0;
                return (
                  <div key={String(s.teacher?._id || s.teacher)}
                    className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-center gap-3 mb-3">
                      <div className="w-9 h-9 rounded-xl bg-indigo-100 dark:bg-indigo-500/15 flex items-center justify-center text-sm font-bold text-indigo-600 dark:text-indigo-400 shrink-0">
                        {s.teacher?.name?.charAt(0)?.toUpperCase() || "T"}
                      </div>
                      <div>
                        <div className="font-semibold text-sm text-slate-800 dark:text-zinc-100">{s.teacher?.name || "Unknown"}</div>
                        <div className="text-xs text-slate-400">{s.teacher?.department || ""}</div>
                      </div>
                    </div>
                    <div className="flex gap-2 flex-wrap">
                      {[
                        { label: "Present", val: s.present, color: "green"  },
                        { label: "Absent",  val: s.absent,  color: "red"    },
                        { label: "Leave",   val: s.leave,   color: "amber"  },
                      ].map(({ label, val, color }) => (
                        <div key={label} className={`flex-1 text-center px-2 py-2 rounded-xl ${
                          color === "green"  ? "bg-green-50 dark:bg-green-500/10"
                          : color === "red"  ? "bg-red-50 dark:bg-red-500/10"
                          : "bg-amber-50 dark:bg-amber-500/10"
                        }`}>
                          <div className={`text-lg font-bold ${
                            color === "green"  ? "text-green-600 dark:text-green-400"
                            : color === "red"  ? "text-red-500 dark:text-red-400"
                            : "text-amber-600 dark:text-amber-400"
                          }`}>{val}</div>
                          <div className="text-xs text-slate-400">{label}</div>
                        </div>
                      ))}
                    </div>
                    <div className="mt-2 text-xs text-slate-400 text-center">
                      {s.total > 0
                        ? `${attendanceRate}% attendance · ${s.total} working days`
                        : "No records"}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Task 2: Per-day attendance table ── */}
          {repLoaded && (() => {
            // Build every date in the selected month
            const monthDays = buildMonthDays(repYear, repMonth);
            // Build a quick-lookup: "teacherId|date" → status
            const lookup = {};
            for (const r of repRecords) {
              const tid = String(r.teacherId?._id || r.teacherId);
              lookup[`${tid}|${r.date}`] = r.status;
            }
            // Which teachers to show: filtered or all
            const visibleTeachers = repTeacher
              ? teachers.filter((t) => String(t._id) === repTeacher)
              : teachers;

            if (visibleTeachers.length === 0) return null;

            return (
              <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
                {/* Table header */}
                <div className="px-5 py-3 bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between flex-wrap gap-2">
                  <span className="text-sm font-bold text-slate-700 dark:text-zinc-200">
                    Day-wise Attendance — {repMonthLabel}
                  </span>
                  <div className="flex items-center gap-3 text-xs">
                    <span className="flex items-center gap-1 text-violet-600 dark:text-violet-400 font-semibold">
                      <MoonStar size={11}/> Sunday = Weekly Off
                    </span>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm min-w-[500px]">
                    <thead>
                      <tr className="bg-slate-50/50 dark:bg-zinc-900/30 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase text-slate-400 tracking-wider">
                        <th className="p-3 sticky left-0 bg-slate-50 dark:bg-zinc-900 z-10 min-w-[100px]">Date</th>
                        <th className="p-3 min-w-[60px]">Day</th>
                        {visibleTeachers.map((t) => (
                          <th key={t._id} className="p-3 text-center min-w-[110px]">{t.name.split(" ")[0]}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                      {monthDays.map((dateStr) => {
                        const sun = isSunday(dateStr);
                        const dayName = DAY_NAMES[new Date(dateStr).getUTCDay()];
                        return (
                          <tr key={dateStr} className={
                            sun
                              ? "bg-violet-50/60 dark:bg-violet-500/5"
                              : "hover:bg-slate-50/50 dark:hover:bg-zinc-800/20 transition-colors"
                          }>
                            {/* Date cell */}
                            <td className={`p-3 font-mono text-xs font-semibold sticky left-0 z-10 ${
                              sun
                                ? "bg-violet-50 dark:bg-violet-500/10 text-violet-600 dark:text-violet-400"
                                : "bg-white dark:bg-zinc-900 text-slate-600 dark:text-zinc-300"
                            }`}>
                              {fmtShortDate(dateStr)}
                            </td>
                            {/* Day name */}
                            <td className={`p-3 text-xs font-bold ${
                              sun ? "text-violet-500 dark:text-violet-400" : "text-slate-400 dark:text-zinc-500"
                            }`}>
                              {dayName}
                            </td>
                            {/* Per-teacher status */}
                            {visibleTeachers.map((t) => {
                              if (sun) {
                                return (
                                  <td key={t._id} className="p-3 text-center">
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold bg-violet-100 dark:bg-violet-500/15 text-violet-600 dark:text-violet-400 border border-violet-200 dark:border-violet-500/20">
                                      <MoonStar size={9}/> Off
                                    </span>
                                  </td>
                                );
                              }
                              const st = lookup[`${String(t._id)}|${dateStr}`];
                              return (
                                <td key={t._id} className="p-3 text-center">
                                  {st ? (
                                    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${statusBg(st)}`}>
                                      {st === "Present" ? <CheckCircle size={9}/>
                                        : st === "Absent"  ? <XCircle size={9}/>
                                        : <Coffee size={9}/>}
                                      {st}
                                    </span>
                                  ) : (
                                    <span className="text-[10px] text-slate-300 dark:text-zinc-600">—</span>
                                  )}
                                </td>
                              );
                            })}
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {repLoaded && repRecords.length === 0 && repSummary.length === 0 && (
            <div className="text-center py-16 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
              <AlertCircle size={32} className="mx-auto mb-3 opacity-50" />
              <p className="font-semibold text-sm">No attendance records found for the selected filters.</p>
            </div>
          )}

          {!repLoaded && (
            <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
              <CalendarDays size={40} className="mx-auto mb-3 text-indigo-400 opacity-60" />
              <p className="font-semibold text-sm">Select filters and click Generate Report</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
