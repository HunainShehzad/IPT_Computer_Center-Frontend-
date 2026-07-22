"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Search, Users, CreditCard, CalendarDays, Printer, CheckCircle, XCircle } from "lucide-react";
import Swal from "sweetalert2";
import { fetchBatches, fetchStudents, fetchAttendanceReport, fetchFees } from "@/lib/api";

// ── helpers ──────────────────────────────────────────────────────────────────
function getWorkingDays(year, month) {
  const days = [];
  const lastDay = new Date(year, month, 0).getDate();
  for (let d = 1; d <= lastDay; d++) {
    const dow = new Date(year, month - 1, d).getDay();
    if (dow >= 1 && dow <= 5) {
      days.push(`${year}-${String(month).padStart(2,"0")}-${String(d).padStart(2,"0")}`);
    }
  }
  return days;
}

function shortDay(dateStr) {
  return new Date(dateStr + "T00:00:00").toLocaleDateString("en-US", { weekday: "short", day: "2-digit" });
}

function toMonthLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
}

function isEligible(admissionDate, year, month) {
  if (!admissionDate) return true;
  return new Date(admissionDate) <= new Date(year, month, 0);
}

const MONTHS = ["January","February","March","April","May","June",
  "July","August","September","October","November","December"]
  .map((label, i) => ({ value: i + 1, label }));
const YEARS = ["2024","2025","2026","2027"];

export default function BulkReportPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const now = new Date();

  const [batches, setBatches]         = useState([]);
  const [selBatch, setSelBatch]       = useState("");
  const [reportType, setReportType]   = useState("attendance"); // "attendance" | "fee"
  const [selMonth, setSelMonth]       = useState(now.getMonth() + 1);
  const [selYear, setSelYear]         = useState(now.getFullYear());

  const [loading, setLoading]         = useState(false);
  const [hasReport, setHasReport]     = useState(false);

  const [students, setStudents]       = useState([]);
  const [attRecords, setAttRecords]   = useState([]);
  const [workingDays, setWorkingDays] = useState([]);
  const [feeRecords, setFeeRecords]   = useState([]);

  useEffect(() => {
    if (!token) return;
    fetchBatches(null, token).then((d) => setBatches(Array.isArray(d) ? d : [])).catch(console.error);
  }, [token]);

  const batchName = batches.find((b) => b._id === selBatch)?.name || "";
  const monthLabel = toMonthLabel(selYear, selMonth);

  const handleGenerate = async () => {
    if (!selBatch) {
      Swal.fire({ icon: "warning", title: "Select a Batch", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    setLoading(true); setHasReport(false);
    setStudents([]); setAttRecords([]); setFeeRecords([]); setWorkingDays([]);
    try {
      const studentData = await fetchStudents(selBatch, { activeOnly: true }, token);
      const list = Array.isArray(studentData) ? studentData : [];
      setStudents(list);

      if (reportType === "attendance") {
        const mm = String(selMonth).padStart(2, "0");
        const lastDay = new Date(selYear, selMonth, 0).getDate();
        const from = `${selYear}-${mm}-01`;
        const to   = `${selYear}-${mm}-${String(lastDay).padStart(2,"0")}`;
        const [days, records] = await Promise.all([
          Promise.resolve(getWorkingDays(selYear, selMonth)),
          fetchAttendanceReport(selBatch, from, to, token),
        ]);
        setWorkingDays(days);
        setAttRecords(Array.isArray(records) ? records : []);
      } else {
        const fees = await fetchFees(selBatch, token);
        setFeeRecords(Array.isArray(fees) ? fees : []);
      }
      setHasReport(true);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  // ── attendance helpers ────────────────────────────────────────────────────
  const getAtt = (studentId, date) =>
    attRecords.find((r) => String(r.studentId) === String(studentId) && r.date === date)?.status ?? null;

  const getSummary = (studentId) => {
    let present = 0, absent = 0;
    workingDays.forEach((d) => {
      const s = getAtt(studentId, d);
      if (s === "Present") present++;
      else if (s === "Absent") absent++;
    });
    return { present, absent, pct: workingDays.length > 0 ? Math.round((present / workingDays.length) * 100) : 0 };
  };

  // ── fee helpers ───────────────────────────────────────────────────────────
  const getFeeStatus = (studentId) => {
    const rec = feeRecords.find((r) => String(r.studentId) === String(studentId) && r.month === monthLabel);
    return rec ? rec.status : "Unpaid";
  };

  const eligibleStudents = students.filter((s) => isEligible(s.admissionDate, selYear, selMonth));
  const paidCount   = eligibleStudents.filter((s) => getFeeStatus(s._id) === "Paid").length;
  const unpaidCount = eligibleStudents.length - paidCount;
  const totalDue    = eligibleStudents.reduce((sum, s) => getFeeStatus(s._id) === "Unpaid" ? sum + (s.decidedFee || 0) : sum, 0);
  const totalCollected = eligibleStudents.reduce((sum, s) => getFeeStatus(s._id) === "Paid" ? sum + (s.decidedFee || 0) : sum, 0);

  // ── RENDER ──────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 sm:p-6 max-w-full text-slate-900 dark:text-zinc-50 space-y-6">

      {/* ── PRINT STYLES ── */}
      <style>{`
        @media screen {
          .print-only { display: none !important; }
        }

        @media print {
          /* Hide all screen-only elements */
          .no-print { display: none !important; }

          /* Isolate: hide everything else, show only #bulk-print */
          body * { visibility: hidden !important; }
          #bulk-print, #bulk-print * { visibility: visible !important; }
          #bulk-print {
            position: fixed !important;
            top: 0 !important; left: 0 !important;
            width: 100% !important;
            background: white !important;
            color: #000 !important;
          }

          /* Page — landscape for attendance (many columns), portrait for fee */
          @page { size: A4 landscape; margin: 1cm 1.4cm; }

          /* ── Report header ── */
          .bulk-print-header {
            border-bottom: 2pt solid #222;
            padding-bottom: 6px;
            margin-bottom: 10px;
            page-break-inside: avoid;
            break-inside: avoid;
            page-break-after: avoid;
            break-after: avoid;
          }
          .bulk-print-header .org  { font-size: 15pt; font-weight: bold; color: #000; margin: 0 0 2px; }
          .bulk-print-header .sub  { font-size: 9pt;  color: #444; margin: 0; }

          /* ── Shared table rules ── */
          #bulk-print table {
            border-collapse: collapse !important;
            width: 100% !important;
            table-layout: auto !important;
            font-size: 8pt !important;
            margin-top: 6px !important;
          }
          #bulk-print thead { display: table-header-group !important; }
          #bulk-print tbody { display: table-row-group !important; }
          #bulk-print tfoot { display: table-footer-group !important; }
          #bulk-print tbody tr { page-break-inside: avoid !important; break-inside: avoid !important; }

          #bulk-print th {
            border: 0.5pt solid #444 !important;
            padding: 3px 4px !important;
            font-size: 7.5pt !important;
            font-weight: bold !important;
            background: #e0e0e0 !important;
            color: #000 !important;
            text-align: center !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #bulk-print td {
            border: 0.5pt solid #999 !important;
            padding: 3px 4px !important;
            font-size: 8pt !important;
            color: #000 !important;
            background: white !important;
          }
          #bulk-print tfoot td {
            background: #f0f0f0 !important;
            font-weight: bold !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          /* Strip colored spans (P/A circles, fee badges) → plain text */
          #bulk-print td span {
            display: inline !important;
            width: auto !important; height: auto !important;
            border-radius: 0 !important;
            background: none !important;
            padding: 0 !important;
            font-size: 8pt !important;
            font-weight: bold !important;
            color: #000 !important;
          }

          /* Print footer */
          .bulk-print-footer {
            margin-top: 8px;
            font-size: 8pt;
            color: #555 !important;
            border-top: 1pt solid #ccc;
            padding-top: 4px;
          }
        }
      `}</style>

      {/* ── PAGE HEADER ── */}
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4 no-print">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
          <Printer size={22} className="text-violet-500" /> Bulk Report
        </h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
          Generate attendance or fee report for all students in a batch at once, then print.
        </p>
      </div>

      {/* ── CONTROLS ── */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm no-print">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Batch</label>
            <select value={selBatch} onChange={(e) => { setSelBatch(e.target.value); setHasReport(false); }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <option value="">-- Select Batch --</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name} [{b.status?.toUpperCase()}]</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Report Type</label>
            <select value={reportType} onChange={(e) => { setReportType(e.target.value); setHasReport(false); }}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
              <option value="attendance">Attendance</option>
              <option value="fee">Fee</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Month / Year</label>
            <div className="flex gap-2">
              <select value={selMonth} onChange={(e) => { setSelMonth(Number(e.target.value)); setHasReport(false); }}
                className="flex-1 px-2 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label.slice(0,3)}</option>)}
              </select>
              <select value={selYear} onChange={(e) => { setSelYear(Number(e.target.value)); setHasReport(false); }}
                className="w-20 px-2 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                {YEARS.map((y) => <option key={y} value={Number(y)}>{y}</option>)}
              </select>
            </div>
          </div>
          <button onClick={handleGenerate} disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-lg text-sm flex items-center justify-center gap-2 shadow">
            <Search size={15} /> {loading ? "Loading..." : "Generate"}
          </button>
        </div>
      </div>

      {/* ── EMPTY STATE ── */}
      {!hasReport && !loading && (
        <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400 no-print">
          <Printer size={40} className="mx-auto mb-3 text-violet-400 opacity-60" />
          <p className="font-semibold text-sm">Select batch, type and month — then click Generate</p>
        </div>
      )}

      {/* ── ATTENDANCE REPORT (screen + print) ── */}
      {hasReport && reportType === "attendance" && eligibleStudents.length > 0 && (
        <>
          {/* Header row with print button — hidden on print */}
          <div className="flex items-center justify-between no-print">
            <div>
              <h2 className="font-bold text-lg text-slate-700 dark:text-zinc-200">
                {batchName} — Attendance — {monthLabel}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{eligibleStudents.length} students · {workingDays.length} working days (Mon–Fri)</p>
            </div>
            <button onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg shadow transition-colors">
              <Printer size={15} /> Print Report
            </button>
          </div>

          {/* Summary cards — hidden on print */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 no-print">
            {[
              { label: "Students",     value: eligibleStudents.length,   color: "blue"  },
              { label: "Working Days", value: workingDays.length, color: "slate" },
              { label: "Avg Present",  value: eligibleStudents.length > 0 ? Math.round(eligibleStudents.reduce((a,s)=>a+getSummary(s._id).present,0)/eligibleStudents.length) : 0, color: "green" },
              { label: "Avg Absent",   value: eligibleStudents.length > 0 ? Math.round(eligibleStudents.reduce((a,s)=>a+getSummary(s._id).absent,0)/eligibleStudents.length)  : 0, color: "red"   },
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
                <p className="text-xs text-slate-400 uppercase tracking-wide">{label}</p>
                <p className={`text-2xl font-bold mt-1 ${color==="green"?"text-green-600 dark:text-green-400":color==="red"?"text-red-500 dark:text-red-400":""}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Print header — visible only on print */}
          <div className="print-report-header hidden">
            <h2>IPT Computer Center — Attendance Report</h2>
            <p>{batchName} &nbsp;·&nbsp; {monthLabel} &nbsp;·&nbsp; {eligibleStudents.length} students &nbsp;·&nbsp; {workingDays.length} working days (Mon–Fri)</p>
          </div>

          {/* Attendance table — screen only, no-print */}
          <div className="no-print print-table-wrap border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
            <div className="overflow-x-auto">
              <table className="print-table text-left border-collapse text-xs min-w-max w-full">
                <thead>
                  <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700">
                    <th className="p-2 text-center font-bold text-slate-500 uppercase text-xs tracking-wider min-w-[32px]">#</th>
                    <th className="p-3 text-left font-bold text-slate-500 uppercase text-xs tracking-wider min-w-[160px]">Student</th>
                    <th className="p-2 text-center font-bold text-slate-500 uppercase text-xs tracking-wider min-w-[100px]">Phone</th>
                    {workingDays.map((d) => (
                      <th key={d} className="p-1 text-center font-semibold text-slate-500 dark:text-zinc-400 min-w-[36px]">
                        <div>{shortDay(d).split(" ")[0]}</div>
                        <div className="text-slate-400 font-normal">{shortDay(d).split(" ")[1]}</div>
                      </th>
                    ))}
                    <th className="p-2 text-center font-bold text-green-600 dark:text-green-400 min-w-[36px]">P</th>
                    <th className="p-2 text-center font-bold text-red-500 dark:text-red-400 min-w-[36px]">A</th>
                    <th className="p-2 text-center font-bold text-slate-400 min-w-[40px]">%</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {eligibleStudents.map((s, i) => {
                    const { present, absent, pct } = getSummary(s._id);
                    return (
                      <tr key={s._id} className="hover:bg-slate-50 dark:hover:bg-zinc-800/40 transition-colors">
                        <td className="p-2 text-center text-slate-400 font-medium">{i + 1}</td>
                        <td className="p-3 font-semibold">
                          <div>{s.name}</div>
                          <div className="text-xs text-slate-400 font-normal">{s.phone}</div>
                        </td>
                        <td className="p-2 text-center text-slate-500 dark:text-zinc-400 text-xs">{s.phone}</td>
                        {workingDays.map((d) => {
                          const st = getAtt(s._id, d);
                          return (
                            <td key={d} className="p-1 text-center">
                              {st === "Present"
                                ? <span className="att-cell-present inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-100 dark:bg-green-500/15 text-green-600 dark:text-green-400 font-bold text-xs">P</span>
                                : st === "Absent"
                                ? <span className="att-cell-absent inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-100 dark:bg-red-500/15 text-red-500 dark:text-red-400 font-bold text-xs">A</span>
                                : <span className="att-cell-empty inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-300 dark:text-zinc-600 text-xs">—</span>}
                            </td>
                          );
                        })}
                        <td className="p-2 text-center font-bold text-green-600 dark:text-green-400">{present}</td>
                        <td className="p-2 text-center font-bold text-red-500 dark:text-red-400">{absent}</td>
                        <td className="p-2 text-center"><span className={`font-bold ${pct>=75?"text-green-600 dark:text-green-400":pct>=50?"text-amber-500":"text-red-500 dark:text-red-400"}`}>{pct}%</span></td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 dark:bg-zinc-800/60 border-t-2 border-slate-200 dark:border-zinc-700 text-xs font-bold">
                    <td colSpan={3} className="p-3 text-slate-600 dark:text-zinc-300 uppercase tracking-wide text-left">
                      Total — {eligibleStudents.length} students
                    </td>
                    {workingDays.map((d) => {
                      const p = eligibleStudents.filter((s) => getAtt(s._id, d) === "Present").length;
                      const a = eligibleStudents.filter((s) => getAtt(s._id, d) === "Absent").length;
                      return <td key={d} className="p-1 text-center text-xs text-slate-500 dark:text-zinc-400">{p}P<br/>{a}A</td>;
                    })}
                    <td className="p-2 text-center text-green-600 dark:text-green-400">{eligibleStudents.reduce((acc,s)=>acc+getSummary(s._id).present,0)}</td>
                    <td className="p-2 text-center text-red-500 dark:text-red-400">{eligibleStudents.reduce((acc,s)=>acc+getSummary(s._id).absent,0)}</td>
                    <td className="p-2 text-center text-slate-400">—</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          {/* Print footer — hidden on screen */}
          <div className="print-footer hidden">
            Printed from IPT Computer Center SMS Portal &nbsp;·&nbsp; {new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}
          </div>
        </>
      )}

      {/* ── FEE REPORT (screen) ── */}
      {hasReport && reportType === "fee" && (
        <>
          <div className="flex items-center justify-between no-print">
            <div>
              <h2 className="font-bold text-lg text-slate-700 dark:text-zinc-200">
                {batchName} — Fee Report — {monthLabel}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">{eligibleStudents.length} eligible students</p>
            </div>
            <button onClick={() => window.print()}
              className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg shadow transition-colors">
              <Printer size={15} /> Print Report
            </button>
          </div>

          {/* Summary cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 no-print">
            {[
              { label: "Students",  value: eligibleStudents.length,             color: "blue"  },
              { label: "Paid",      value: paidCount,                           color: "green" },
              { label: "Unpaid",    value: unpaidCount,                         color: "red"   },
              { label: "Collected", value: `Rs.${totalCollected.toLocaleString()}`, color: "emerald"},
            ].map(({ label, value, color }) => (
              <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
                <p className="text-xs text-slate-400 uppercase tracking-wide">{label}</p>
                <p className={`text-xl font-bold mt-1 ${color==="green"?"text-green-600 dark:text-green-400":color==="red"?"text-red-500 dark:text-red-400":color==="emerald"?"text-emerald-600 dark:text-emerald-400":""}`}>{value}</p>
              </div>
            ))}
          </div>

          {/* Screen fee table — no-print */}
          <div className="no-print border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
            <div className="px-5 py-3 bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 dark:text-zinc-200">{batchName} — {monthLabel}</span>
              <div className="flex gap-3">
                <span className="text-green-600 dark:text-green-400 font-semibold">Collected: Rs.{totalCollected.toLocaleString()}</span>
                <span className="text-red-500 dark:text-red-400 font-semibold">Pending: Rs.{totalDue.toLocaleString()}</span>
              </div>
            </div>
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-zinc-900/30 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase text-slate-400 tracking-wider">
                  <th className="p-4">#</th>
                  <th className="p-4">Student Name</th>
                  <th className="p-4">Phone</th>
                  <th className="p-4 text-center">Monthly Fee</th>
                  <th className="p-4 text-center">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {eligibleStudents.map((s, idx) => {
                  const status = getFeeStatus(s._id);
                  const isPaid = status === "Paid";
                  return (
                    <tr key={s._id} className={`transition-colors ${isPaid ? "hover:bg-green-50/50 dark:hover:bg-green-500/5" : "hover:bg-red-50/50 dark:hover:bg-red-500/5"}`}>
                      <td className="p-4 text-slate-400 font-medium">{idx + 1}</td>
                      <td className="p-4 font-semibold text-slate-800 dark:text-zinc-100">{s.name}</td>
                      <td className="p-4 text-slate-500 dark:text-zinc-400">{s.phone}</td>
                      <td className="p-4 text-center font-semibold">Rs.{(s.decidedFee || 0).toLocaleString()}</td>
                      <td className="p-4 text-center">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${isPaid ? "border-green-200 dark:border-green-500/20 bg-green-100 dark:bg-green-500/10 text-green-700 dark:text-green-400" : "border-red-200 dark:border-red-500/20 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"}`}>
                          {isPaid ? <CheckCircle size={11}/> : <XCircle size={11}/>} {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-slate-50 dark:bg-zinc-800/60 border-t-2 border-slate-200 dark:border-zinc-700 text-xs font-bold">
                  <td colSpan={3} className="p-4 text-slate-600 dark:text-zinc-300 uppercase tracking-wide">Total ({eligibleStudents.length} students)</td>
                  <td className="p-4 text-center">Rs.{eligibleStudents.reduce((s,st)=>s+(st.decidedFee||0),0).toLocaleString()}</td>
                  <td className="p-4 text-center">
                    <span className="text-green-600 dark:text-green-400 mr-2">{paidCount} Paid</span>
                    <span className="text-red-500 dark:text-red-400">{unpaidCount} Unpaid</span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </>
      )}

      {hasReport && eligibleStudents.length === 0 && (
        <div className="text-center py-16 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400 no-print">
          No students found for the selected month.
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          PRINT-ONLY OUTPUT — hidden on screen, shown only when printing
          ════════════════════════════════════════════════════════════════ */}
      {hasReport && (
        <div id="bulk-print">

          {/* ── Print: Attendance ── */}
          {reportType === "attendance" && eligibleStudents.length > 0 && (
            <>
              {/* Header */}
              <div className="print-header" style={{borderBottom:"2pt solid #222",paddingBottom:"8px",marginBottom:"12px"}}>
                <div style={{fontSize:"16pt",fontWeight:"bold",letterSpacing:"0.5px"}}>IPT Computer Center</div>
                <div style={{fontSize:"10pt",color:"#444",marginTop:"2px"}}>
                  Attendance Report — {batchName} — {monthLabel}
                </div>
                <div style={{fontSize:"9pt",color:"#666",marginTop:"1px"}}>
                  Total Students: {eligibleStudents.length} &nbsp;|&nbsp; Working Days: {workingDays.length} (Mon–Fri)
                </div>
              </div>

              {/* Attendance table */}
              <table>
                <thead>
                  <tr>
                    <th style={{minWidth:"30px"}}>#</th>
                    <th style={{minWidth:"140px",textAlign:"left"}}>Student Name</th>
                    <th style={{minWidth:"100px"}}>Phone</th>
                    {workingDays.map((d) => (
                      <th key={d} style={{minWidth:"28px",textAlign:"center",fontSize:"7.5pt"}}>
                        {shortDay(d).split(" ")[0]}<br/>{shortDay(d).split(" ")[1]}
                      </th>
                    ))}
                    <th style={{minWidth:"28px"}}>P</th>
                    <th style={{minWidth:"28px"}}>A</th>
                    <th style={{minWidth:"32px"}}>%</th>
                  </tr>
                </thead>
                <tbody>
                  {eligibleStudents.map((s, i) => {
                    const { present, absent, pct } = getSummary(s._id);
                    return (
                      <tr key={s._id}>
                        <td style={{textAlign:"center"}}>{i + 1}</td>
                        <td>{s.name}</td>
                        <td style={{textAlign:"center"}}>{s.phone}</td>
                        {workingDays.map((d) => {
                          const st = getAtt(s._id, d);
                          return (
                            <td key={d} style={{textAlign:"center",fontWeight:"bold",
                              color: st === "Present" ? "#000" : st === "Absent" ? "#000" : "#aaa"}}>
                              {st === "Present" ? "P" : st === "Absent" ? "A" : "—"}
                            </td>
                          );
                        })}
                        <td style={{textAlign:"center",fontWeight:"bold"}}>{present}</td>
                        <td style={{textAlign:"center",fontWeight:"bold"}}>{absent}</td>
                        <td style={{textAlign:"center",fontWeight:"bold"}}>{pct}%</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={3} style={{fontWeight:"bold",textAlign:"left"}}>
                      Total — {eligibleStudents.length} students
                    </td>
                    {workingDays.map((d) => {
                      const p = eligibleStudents.filter((s) => getAtt(s._id, d) === "Present").length;
                      const a = eligibleStudents.filter((s) => getAtt(s._id, d) === "Absent").length;
                      return <td key={d} style={{textAlign:"center",fontSize:"7.5pt"}}>{p}P<br/>{a}A</td>;
                    })}
                    <td style={{textAlign:"center"}}>{eligibleStudents.reduce((acc,s)=>acc+getSummary(s._id).present,0)}</td>
                    <td style={{textAlign:"center"}}>{eligibleStudents.reduce((acc,s)=>acc+getSummary(s._id).absent,0)}</td>
                    <td style={{textAlign:"center"}}>—</td>
                  </tr>
                </tfoot>
              </table>

              {/* Print footer */}
              <div style={{marginTop:"10px",fontSize:"8pt",color:"#666",borderTop:"1pt solid #ccc",paddingTop:"4px"}}>
                Printed from IPT Computer Center SMS Portal &nbsp;·&nbsp; {new Date().toLocaleDateString("en-GB", {day:"2-digit",month:"short",year:"numeric"})}
              </div>
            </>
          )}

          {/* ── Print: Fee ── */}
          {reportType === "fee" && eligibleStudents.length > 0 && (
            <>
              {/* Header */}
              <div className="print-header" style={{borderBottom:"2pt solid #222",paddingBottom:"8px",marginBottom:"12px"}}>
                <div style={{fontSize:"16pt",fontWeight:"bold",letterSpacing:"0.5px"}}>IPT Computer Center</div>
                <div style={{fontSize:"10pt",color:"#444",marginTop:"2px"}}>
                  Fee Report — {batchName} — {monthLabel}
                </div>
                <div style={{fontSize:"9pt",color:"#666",marginTop:"1px"}}>
                  Total Students: {eligibleStudents.length} &nbsp;|&nbsp; Paid: {paidCount} &nbsp;|&nbsp; Unpaid: {unpaidCount} &nbsp;|&nbsp; Collected: Rs.{totalCollected.toLocaleString()} &nbsp;|&nbsp; Pending: Rs.{totalDue.toLocaleString()}
                </div>
              </div>

              {/* Fee table */}
              <table>
                <thead>
                  <tr>
                    <th style={{width:"32px",textAlign:"center"}}>#</th>
                    <th style={{textAlign:"left"}}>Student Name</th>
                    <th style={{textAlign:"center"}}>Phone</th>
                    <th style={{textAlign:"center"}}>Admission Date</th>
                    <th style={{textAlign:"center"}}>Monthly Fee</th>
                    <th style={{textAlign:"center"}}>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {eligibleStudents.map((s, idx) => {
                    const status = getFeeStatus(s._id);
                    return (
                      <tr key={s._id}>
                        <td style={{textAlign:"center"}}>{idx + 1}</td>
                        <td>{s.name}</td>
                        <td style={{textAlign:"center"}}>{s.phone}</td>
                        <td style={{textAlign:"center"}}>
                          {s.admissionDate ? new Date(s.admissionDate).toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"}) : "—"}
                        </td>
                        <td style={{textAlign:"center"}}>Rs.{(s.decidedFee||0).toLocaleString()}</td>
                        <td style={{textAlign:"center",fontWeight:"bold"}}>
                          {status === "Paid" ? "✓ Paid" : "✗ Unpaid"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={4} style={{textAlign:"left",fontWeight:"bold"}}>
                      Total ({eligibleStudents.length} students)
                    </td>
                    <td style={{textAlign:"center",fontWeight:"bold"}}>
                      Rs.{eligibleStudents.reduce((s,st)=>s+(st.decidedFee||0),0).toLocaleString()}
                    </td>
                    <td style={{textAlign:"center",fontWeight:"bold"}}>
                      {paidCount} Paid / {unpaidCount} Unpaid
                    </td>
                  </tr>
                </tfoot>
              </table>

              {/* Print footer */}
              <div style={{marginTop:"10px",fontSize:"8pt",color:"#666",borderTop:"1pt solid #ccc",paddingTop:"4px"}}>
                Printed from IPT Computer Center SMS Portal &nbsp;·&nbsp; {new Date().toLocaleDateString("en-GB",{day:"2-digit",month:"short",year:"numeric"})}
              </div>
            </>
          )}
        </div>
      )}

    </div>
  );
}
