"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Search, Users, CheckCircle, XCircle, CalendarDays } from "lucide-react";
import Swal from "sweetalert2";
import { fetchBatches, fetchStudents, fetchAttendanceReport } from "@/lib/api";

function getWorkingDays(from, to) {
  const days = [];
  const [fy, fm, fd] = from.split("-").map(Number);
  const [ty, tm, td] = to.split("-").map(Number);
  const start = new Date(fy, fm - 1, fd);
  const end   = new Date(ty, tm - 1, td);
  const cur = new Date(start);
  while (cur <= end) {
    const dow = cur.getDay();
    if (dow >= 1 && dow <= 5) {
      const y = cur.getFullYear();
      const m = String(cur.getMonth() + 1).padStart(2, "0");
      const d = String(cur.getDate()).padStart(2, "0");
      days.push(`${y}-${m}-${d}`);
    }
    cur.setDate(cur.getDate() + 1);
  }
  return days;
}

function shortLabel(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { weekday: "short", day: "2-digit" });
}

function monthLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleString("en-US", { month: "long", year: "numeric" });
}

// Returns true if the student was admitted on or before the last day of the selected month/year
function isEligible(admissionDate, year, month) {
  if (!admissionDate) return true;
  const lastDayOfMonth = new Date(Number(year), Number(month), 0); // day 0 of next month = last day of this month
  return new Date(admissionDate) <= lastDayOfMonth;
}

export default function AttendanceReport() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const now = new Date();

  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1).padStart(2, "0"));
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [students, setStudents] = useState([]);
  const [records, setRecords] = useState([]);
  const [workingDays, setWorkingDays] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const months = ["January","February","March","April","May","June","July","August","September","October","November","December"].map((label, i) => ({ value: String(i + 1).padStart(2, "0"), label }));
  const years = ["2024", "2025", "2026", "2027"];

  useEffect(() => {
    if (!token) return;
    fetchBatches(null, token).then((d) => setBatches(Array.isArray(d) ? d : [])).catch(console.error);
  }, [token]);

  const handleFetch = async () => {
    if (!selectedBatch) {
      Swal.fire({ icon: "warning", title: "No Batch Selected", text: "Please select a batch first.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    setLoading(true); setHasSearched(true); setStudents([]); setRecords([]); setWorkingDays([]);
    try {
      const year = Number(selectedYear); const month = Number(selectedMonth);
      const from = `${selectedYear}-${selectedMonth}-01`;
      const lastDay = new Date(year, month, 0).getDate();
      const to = `${selectedYear}-${selectedMonth}-${String(lastDay).padStart(2, "0")}`;
      const days = getWorkingDays(from, to);
      setWorkingDays(days);
      const [studentData, reportData] = await Promise.all([
        fetchStudents(selectedBatch, { activeOnly: true }, token),
        fetchAttendanceReport(selectedBatch, from, to, token),
      ]);
      setStudents(Array.isArray(studentData) ? studentData : []);
      setRecords(Array.isArray(reportData) ? reportData : []);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message || "Failed to load report.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  const getStatus = (studentId, date) => records.find((r) => String(r.studentId) === String(studentId) && r.date === date)?.status ?? null;
  const getSummary = (studentId) => {
    let present = 0, absent = 0, notMarked = 0;
    workingDays.forEach((d) => { const s = getStatus(studentId, d); if (s === "Present") present++; else if (s === "Absent") absent++; else notMarked++; });
    return { present, absent, notMarked, total: workingDays.length };
  };
  const eligibleStudents = students.filter((s) => isEligible(s.admissionDate, selectedYear, selectedMonth));
  const getDayTotals = (date) => {
    let present = 0, absent = 0;
    eligibleStudents.forEach((s) => { const st = getStatus(s._id, date); if (st === "Present") present++; else if (st === "Absent") absent++; });
    return { present, absent };
  };
  const grandTotals = eligibleStudents.reduce((acc, s) => { const { present, absent, notMarked } = getSummary(s._id); acc.present += present; acc.absent += absent; acc.notMarked += notMarked; return acc; }, { present: 0, absent: 0, notMarked: 0 });
  const batchName = batches.find((b) => b._id === selectedBatch)?.name || "";

  return (
    <div className="p-4 sm:p-6 max-w-full text-slate-900 dark:text-zinc-50 space-y-6">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><CalendarDays size={22} className="text-blue-500" /> Attendance Report</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Monthly attendance grid — Mon–Fri only.</p>
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Batch</label>
          <select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <option value="">-- Select Batch --</option>
            {batches.map((b) => <option key={b._id} value={b._id}>{b.name} [{b.status?.toUpperCase()}]</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Month</label>
          <select value={selectedMonth} onChange={(e) => setSelectedMonth(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            {months.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Year</label>
          <select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            {years.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <button onClick={handleFetch} disabled={loading} className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-lg text-sm transition-all flex items-center justify-center gap-2 shadow">
          <Search size={15} /> {loading ? "Loading..." : "Generate Report"}
        </button>
      </div>

      {hasSearched && !loading && (
        eligibleStudents.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">No students found for the selected month.</div>
        ) : (
          <>
            <div className="flex items-center justify-between">
              <h2 className="font-bold text-lg text-slate-700 dark:text-zinc-200">{batchName} — {monthLabel(Number(selectedYear), Number(selectedMonth))}</h2>
              <span className="text-xs bg-blue-100 dark:bg-blue-900/40 text-blue-700 dark:text-blue-300 px-3 py-1 rounded-full font-medium">{workingDays.length} working days</span>
            </div>
            <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
              <div className="overflow-x-auto">
                <table className="text-left border-collapse text-xs min-w-max w-full">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700">
                      <th className="p-3 font-bold uppercase tracking-wider text-slate-500 dark:text-zinc-400 sticky left-0 bg-slate-50 dark:bg-zinc-800 z-10 min-w-[160px]">Student</th>
                      {workingDays.map((d) => (
                        <th key={d} className="p-2 text-center font-semibold text-slate-500 dark:text-zinc-400 min-w-[52px]">
                          <div className="leading-tight">{shortLabel(d).split(" ")[0]}</div>
                          <div className="text-slate-400 dark:text-zinc-500 font-normal">{shortLabel(d).split(" ")[1]}</div>
                        </th>
                      ))}
                      <th className="p-3 text-center font-bold text-green-600 dark:text-green-400 min-w-[60px]">P</th>
                      <th className="p-3 text-center font-bold text-red-500 dark:text-red-400 min-w-[60px]">A</th>
                      <th className="p-3 text-center font-bold text-slate-400 min-w-[60px]">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                    {eligibleStudents.map((student) => {
                      const { present, absent, total } = getSummary(student._id);
                      const pct = total > 0 ? Math.round((present / total) * 100) : 0;
                      return (
                        <tr key={student._id} className="hover:bg-slate-50 dark:hover:bg-zinc-800/40 transition-colors">
                          <td className="p-3 font-semibold sticky left-0 bg-white dark:bg-zinc-900 z-10"><div>{student.name}</div><div className="text-xs text-slate-400 font-normal">{student.phone}</div></td>
                          {workingDays.map((d) => {
                            const st = getStatus(student._id, d);
                            return (
                              <td key={d} className="p-2 text-center">
                                {st === "Present" ? <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-green-100 dark:bg-green-500/15 text-green-600 dark:text-green-400 font-bold text-xs">P</span>
                                : st === "Absent" ? <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-red-100 dark:bg-red-500/15 text-red-500 dark:text-red-400 font-bold text-xs">A</span>
                                : <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-300 dark:text-zinc-600 text-xs">—</span>}
                              </td>
                            );
                          })}
                          <td className="p-3 text-center font-bold text-green-600 dark:text-green-400">{present}</td>
                          <td className="p-3 text-center font-bold text-red-500 dark:text-red-400">{absent}</td>
                          <td className="p-3 text-center"><span className={`font-bold ${pct >= 75 ? "text-green-600 dark:text-green-400" : pct >= 50 ? "text-amber-500" : "text-red-500 dark:text-red-400"}`}>{pct}%</span></td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="bg-slate-50 dark:bg-zinc-800 border-t-2 border-slate-200 dark:border-zinc-700 font-bold text-xs">
                      <td className="p-3 text-slate-600 dark:text-zinc-300 sticky left-0 bg-slate-50 dark:bg-zinc-800 z-10 uppercase tracking-wide">Daily Total</td>
                      {workingDays.map((d) => { const { present, absent } = getDayTotals(d); return (<td key={d} className="p-2 text-center"><div className="text-green-600 dark:text-green-400">{present}</div><div className="text-red-500 dark:text-red-400">{absent}</div></td>); })}
                      <td className="p-3 text-center text-green-600 dark:text-green-400">{grandTotals.present}</td>
                      <td className="p-3 text-center text-red-500 dark:text-red-400">{grandTotals.absent}</td>
                      <td className="p-3 text-center text-slate-400">—</td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: "Students", value: eligibleStudents.length, icon: Users, color: "blue" },
                { label: "Working Days", value: workingDays.length, icon: CalendarDays, color: "slate" },
                { label: "Total Present", value: grandTotals.present, icon: CheckCircle, color: "green" },
                { label: "Total Absent", value: grandTotals.absent, icon: XCircle, color: "red" },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${color === "green" ? "bg-green-100 dark:bg-green-500/15" : color === "red" ? "bg-red-100 dark:bg-red-500/15" : color === "blue" ? "bg-blue-100 dark:bg-blue-500/15" : "bg-slate-100 dark:bg-zinc-800"}`}>
                    <Icon size={18} className={`${color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-500 dark:text-red-400" : color === "blue" ? "text-blue-600 dark:text-blue-400" : "text-slate-500 dark:text-zinc-400"}`} />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 uppercase tracking-wide">{label}</p>
                    <p className={`text-xl font-bold ${color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-500 dark:text-red-400" : ""}`}>{value}</p>
                  </div>
                </div>
              ))}
            </div>
          </>
        )
      )}

      {!hasSearched && (
        <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
          <CalendarDays size={40} className="mx-auto mb-3 text-blue-400 opacity-60" />
          <p className="font-semibold text-sm">Select a batch and month, then click Generate Report</p>
        </div>
      )}
    </div>
  );
}
