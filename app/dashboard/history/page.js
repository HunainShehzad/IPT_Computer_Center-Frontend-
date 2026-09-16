"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { Search, Users, CreditCard, CalendarDays, Printer, ChevronLeft, CheckCircle, XCircle } from "lucide-react";
import Swal from "sweetalert2";
import { fetchBatches, fetchStudents, fetchAttendanceReport, fetchFees } from "@/lib/api";

// ── helpers ──────────────────────────────────────────────────────────────────
function getWorkingDays(year, month) {
  const days = [];
  const lastDay = new Date(year, month, 0).getDate();
  for (let d = 1; d <= lastDay; d++) {
    const date = new Date(year, month - 1, d);
    const dow = date.getDay();
    if (dow >= 1 && dow <= 5) {
      const mm = String(month).padStart(2, "0");
      const dd = String(d).padStart(2, "0");
      days.push(`${year}-${mm}-${dd}`);
    }
  }
  return days;
}

function shortLabel(dateStr) {
  const d = new Date(dateStr + "T00:00:00");
  return d.toLocaleDateString("en-US", { weekday: "short", day: "2-digit" });
}

function toMonthLabel(year, month) {
  return new Date(year, month - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
}

function isEligible(admissionDate, year, month) {
  if (!admissionDate) return true;
  const lastDay = new Date(year, month, 0);
  return new Date(admissionDate) <= lastDay;
}

const MONTHS = ["January","February","March","April","May","June",
  "July","August","September","October","November","December"]
  .map((label, i) => ({ value: i + 1, label }));
const YEARS = ["2024","2025","2026","2027"];

// ── Main Component ────────────────────────────────────────────────────────────
export default function StudentHistoryPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const now = new Date();

  // Step state: "list" | "report"
  const [step, setStep] = useState("list");

  // Student list state
  const [batches, setBatches] = useState([]);
  const [filterBatch, setFilterBatch] = useState("");
  const [allStudents, setAllStudents] = useState([]);
  const [listLoading, setListLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  // Selected student + report config
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [selectedBatchName, setSelectedBatchName] = useState("");
  const [activeTab, setActiveTab] = useState("attendance"); // "attendance" | "fee"
  const [selMonth, setSelMonth] = useState(now.getMonth() + 1);
  const [selYear, setSelYear] = useState(now.getFullYear());

  // Report data
  const [reportLoading, setReportLoading] = useState(false);
  const [hasReport, setHasReport] = useState(false);
  const [attendanceRecords, setAttendanceRecords] = useState([]);
  const [workingDays, setWorkingDays] = useState([]);
  const [feeRecords, setFeeRecords] = useState([]);

  const printRef = useRef(null);

  // Load batches once
  useEffect(() => {
    if (!token) return;
    fetchBatches(null, token).then((d) => setBatches(Array.isArray(d) ? d : [])).catch(console.error);
  }, [token]);

  // Fetch student list for the selected batch
  const handleLoadStudents = async () => {
    if (!filterBatch) {
      Swal.fire({ icon: "warning", title: "Select a Batch", text: "Please choose a batch first.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    setListLoading(true); setSearched(true); setAllStudents([]);
    try {
      const data = await fetchStudents(filterBatch, {}, token);
      setAllStudents(Array.isArray(data) ? data : []);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setListLoading(false);
  };

  // Click a student → go to report view
  const openStudent = (student) => {
    const batch = batches.find((b) => String(b._id) === String(student.batchId));
    setSelectedStudent(student);
    setSelectedBatchName(batch?.name || "");
    setActiveTab("attendance");
    setHasReport(false);
    setAttendanceRecords([]); setFeeRecords([]); setWorkingDays([]);
    setStep("report");
  };

  // Go back to list
  const goBack = () => { setStep("list"); setSelectedStudent(null); setHasReport(false); };

  // Generate report for selected student + tab + month
  const handleGenerateReport = async () => {
    setReportLoading(true); setHasReport(false);
    setAttendanceRecords([]); setFeeRecords([]); setWorkingDays([]);
    try {
      if (activeTab === "attendance") {
        const mm = String(selMonth).padStart(2, "0");
        const lastDay = new Date(selYear, selMonth, 0).getDate();
        const from = `${selYear}-${mm}-01`;
        const to   = `${selYear}-${mm}-${String(lastDay).padStart(2, "0")}`;
        const days = getWorkingDays(selYear, selMonth);
        // Fetch attendance for this specific student (regardless of batch)
        const data = await fetchAttendanceReport(String(selectedStudent.batchId), from, to, token, [selectedStudent._id]);
        setWorkingDays(days);
        setAttendanceRecords(Array.isArray(data) ? data : []);
      } else {
        // Fetch fees for this specific student (regardless of batch)
        const data = await fetchFees(String(selectedStudent.batchId), token, [selectedStudent._id]);
        setFeeRecords(Array.isArray(data) ? data : []);
      }
      setHasReport(true);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setReportLoading(false);
  };

  // Reset report when tab or month changes
  const switchTab = (tab) => { setActiveTab(tab); setHasReport(false); setAttendanceRecords([]); setFeeRecords([]); setWorkingDays([]); };

  // Derived: attendance for this student
  const myAttendance = attendanceRecords.filter((r) => String(r.studentId) === String(selectedStudent?._id));
  const getStatus = (date) => myAttendance.find((r) => r.date === date)?.status ?? null;
  const presentCount = workingDays.filter((d) => getStatus(d) === "Present").length;
  const absentCount  = workingDays.filter((d) => getStatus(d) === "Absent").length;
  const pct = workingDays.length > 0 ? Math.round((presentCount / workingDays.length) * 100) : 0;

  // Derived: fee for this student for the selected month
  const targetLabel = toMonthLabel(selYear, selMonth);
  const eligible = selectedStudent ? isEligible(selectedStudent.admissionDate, selYear, selMonth) : false;
  const feeRec = feeRecords.find((r) => String(r.studentId) === String(selectedStudent?._id) && r.month === targetLabel);
  const feeStatus = feeRec ? feeRec.status : "Unpaid";

  // Filtered student list
  const filteredStudents = allStudents.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
    s.phone.includes(searchQuery)
  );

  // ── RENDER ─────────────────────────────────────────────────────────────────
  return (
    <div className="p-4 sm:p-6 max-w-full text-slate-900 dark:text-zinc-50 space-y-6">

      {/* ── PRINT STYLES ── */}
      <style>{`
        @media screen {
          .print-only { display: none !important; }
        }

        @media print {
          /* Hide entire page chrome — sidebar, navbar, buttons, screen tables */
          body * { visibility: hidden !important; }

          /* Show only the print area */
          #print-area,
          #print-area * { visibility: visible !important; }

          /* Position print area at top-left so it flows naturally across pages */
          #print-area {
            position: fixed !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            background: white !important;
            color: #000 !important;
          }

          /* Page — Portrait, no browser header/footer */
          @page {
            size: A4 portrait;
            margin: 1cm 1.2cm;
          }

          /* ── Report header block ── */
          .print-org {
            font-size: 16pt;
            font-weight: bold;
            color: #000;
            margin: 0 0 3px 0;
          }
          .print-sub {
            font-size: 10pt;
            color: #444;
            margin: 0 0 10px 0;
            padding-bottom: 6px;
            border-bottom: 2pt solid #222;
          }

          /* ── Tables ── */
          #print-area table {
            border-collapse: collapse !important;
            width: 100% !important;
            table-layout: fixed !important;
            font-size: 7pt !important;
            margin-top: 8px !important;
          }
          #print-area thead { display: table-header-group !important; }
          #print-area tbody { display: table-row-group !important; }
          #print-area tfoot { display: table-footer-group !important; }

          #print-area tbody tr {
            page-break-inside: avoid !important;
            break-inside: avoid !important;
          }

          /* Strip the screen wrapper styling */
          #print-area > div.border {
            border: none !important;
            border-radius: 0 !important;
            box-shadow: none !important;
            overflow: visible !important;
          }
          #print-area > div.border > div {
            overflow: visible !important;
          }

          #print-area th {
            border: 0.5pt solid #444 !important;
            padding: 2px 3px !important;
            background: #e0e0e0 !important;
            font-weight: bold !important;
            font-size: 6.5pt !important;
            color: #000 !important;
            text-align: center !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          /* First th (Student column) — left aligned, fixed width */
          #print-area th:first-child {
            text-align: left !important;
            width: 2.8cm !important;
          }
          /* Date columns — equal narrow width */
          #print-area th:not(:first-child):not(:nth-last-child(-n+3)) {
            width: 0.55cm !important;
          }
          /* P / A / % summary columns */
          #print-area th:nth-last-child(1),
          #print-area th:nth-last-child(2),
          #print-area th:nth-last-child(3) {
            width: 0.65cm !important;
          }
          #print-area td {
            border: 0.5pt solid #999 !important;
            padding: 2px 3px !important;
            font-size: 7pt !important;
            color: #000 !important;
            background: white !important;
            text-align: center !important;
          }
          /* First td (Student name cell) — left aligned, bold */
          #print-area td:first-child {
            text-align: left !important;
            font-weight: bold !important;
            color: #000 !important;
            font-size: 7pt !important;
          }
          /* Strip colored inline spans — show plain text */
          #print-area td span {
            display: inline !important;
            width: auto !important;
            height: auto !important;
            border-radius: 0 !important;
            background: none !important;
            padding: 0 !important;
            font-size: 7pt !important;
            font-weight: bold !important;
            color: #000 !important;
          }
          #print-area tfoot td {
            background: #f0f0f0 !important;
            font-weight: bold !important;
            text-align: left !important;
            font-size: 7pt !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }

          /* Print footer */
          .print-footer {
            margin-top: 10px;
            font-size: 8pt;
            color: #666;
            border-top: 1pt solid #ccc;
            padding-top: 4px;
          }
        }
      `}</style>

      {/* ── STUDENT LIST VIEW ── */}
      {step === "list" && (
        <>
          <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Users size={22} className="text-blue-500" /> Student Records
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Select a student to view their attendance or fee report.</p>
          </div>

          {/* Filters */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Batch</label>
              <select value={filterBatch} onChange={(e) => setFilterBatch(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                <option value="">-- Select Batch --</option>
                {batches.map((b) => <option key={b._id} value={b._id}>{b.name} [{b.status?.toUpperCase()}]</option>)}
              </select>
            </div>
            <button onClick={handleLoadStudents} disabled={listLoading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-lg text-sm flex items-center justify-center gap-2 shadow">
              <Search size={15} /> {listLoading ? "Loading..." : "Load Students"}
            </button>
          </div>
        </>
      )}

      {/* Student list table */}
      {step === "list" && searched && !listLoading && (
        filteredStudents.length === 0 && allStudents.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
            No students found in this batch.
          </div>
        ) : (
          <>
            <div className="flex items-center gap-3">
              <input value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by name or phone…"
                className="flex-1 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 max-w-xs" />
              <span className="text-xs text-slate-400">{filteredStudents.length} student{filteredStudents.length !== 1 ? "s" : ""}</span>
            </div>
            <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
              <table className="w-full text-left text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-xs font-bold uppercase text-slate-400 tracking-wider">
                    <th className="p-4">#</th>
                    <th className="p-4">Student</th>
                    <th className="p-4">Phone</th>
                    <th className="p-4">Admission</th>
                    <th className="p-4">Fee/Mo</th>
                    <th className="p-4">Status</th>
                    <th className="p-4 text-center">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {filteredStudents.map((s, i) => (
                    <tr key={s._id} className="hover:bg-slate-50 dark:hover:bg-zinc-800/40 transition-colors">
                      <td className="p-4 text-slate-400 font-medium">{i + 1}</td>
                      <td className="p-4 font-semibold text-slate-800 dark:text-zinc-100">{s.name}</td>
                      <td className="p-4 text-slate-500 dark:text-zinc-400">{s.phone}</td>
                      <td className="p-4 text-slate-500 dark:text-zinc-400 text-xs">
                        {s.admissionDate ? new Date(s.admissionDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                      </td>
                      <td className="p-4 font-semibold">Rs.{(s.decidedFee || 0).toLocaleString()}</td>
                      <td className="p-4">
                        <span className={`text-xs font-bold px-2 py-1 rounded-full ${s.status === "active" ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400" : "bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400"}`}>
                          {s.status === "active" ? "Active" : "Left"}
                        </span>
                      </td>
                      <td className="p-4 text-center">
                        <button onClick={() => openStudent(s)}
                          className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors">
                          View Reports
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )
      )}

      {step === "list" && !searched && (
        <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
          <Users size={40} className="mx-auto mb-3 text-blue-400 opacity-60" />
          <p className="font-semibold text-sm">Select a batch and click Load Students</p>
        </div>
      )}

      {/* ── REPORT VIEW ── */}
      {step === "report" && selectedStudent && (
        <>
          {/* Back + Student header */}
          <div className="flex items-center gap-3 no-print">
            <button onClick={goBack} className="flex items-center gap-1.5 text-sm text-blue-600 dark:text-blue-400 hover:underline font-medium">
              <ChevronLeft size={16} /> Back to Students
            </button>
          </div>

          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm no-print">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold text-slate-800 dark:text-zinc-100">{selectedStudent.name}</h2>
                <p className="text-sm text-slate-400 mt-0.5">{selectedStudent.phone} · {selectedBatchName} · Joined {selectedStudent.admissionDate ? new Date(selectedStudent.admissionDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</p>
              </div>
              <span className={`self-start sm:self-center px-3 py-1 rounded-full text-xs font-bold ${selectedStudent.status === "active" ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400" : "bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400"}`}>
                {selectedStudent.status === "active" ? "● Active" : "● Left"}
              </span>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex gap-2 no-print">
            {[{ id: "attendance", label: "Attendance Report", icon: CalendarDays }, { id: "fee", label: "Fee Report", icon: CreditCard }].map(({ id, label, icon: Icon }) => (
              <button key={id} onClick={() => switchTab(id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold transition-all border ${activeTab === id ? "bg-blue-600 text-white border-blue-600 shadow" : "bg-white dark:bg-zinc-900 border-slate-200 dark:border-zinc-800 text-slate-600 dark:text-zinc-400 hover:border-blue-400"}`}>
                <Icon size={15} /> {label}
              </button>
            ))}
          </div>

          {/* Month / Year picker + Generate */}
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm grid grid-cols-2 sm:grid-cols-4 gap-3 items-end no-print">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Month</label>
              <select value={selMonth} onChange={(e) => { setSelMonth(Number(e.target.value)); setHasReport(false); }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                {MONTHS.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Year</label>
              <select value={selYear} onChange={(e) => { setSelYear(Number(e.target.value)); setHasReport(false); }}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
                {YEARS.map((y) => <option key={y} value={Number(y)}>{y}</option>)}
              </select>
            </div>
            <div className="sm:col-span-2">
              <button onClick={handleGenerateReport} disabled={reportLoading}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-lg text-sm flex items-center justify-center gap-2 shadow">
                <Search size={15} /> {reportLoading ? "Loading..." : "Generate Report"}
              </button>
            </div>
          </div>

          {/* ── ATTENDANCE REPORT OUTPUT ── */}
          {hasReport && activeTab === "attendance" && (
            <>
              {/* Print button */}
              <div className="flex items-center justify-between no-print">
                <h3 className="font-bold text-slate-700 dark:text-zinc-200">
                  {selectedStudent.name} — Attendance — {toMonthLabel(selYear, selMonth)}
                </h3>
                <button onClick={() => window.print()}
                  className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg shadow transition-colors">
                  <Printer size={15} /> Print Report
                </button>
              </div>

              {/* Summary cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 no-print">
                {[
                  { label: "Working Days", value: workingDays.length, color: "blue" },
                  { label: "Present",      value: presentCount,       color: "green" },
                  { label: "Absent",       value: absentCount,        color: "red" },
                  { label: "Attendance %", value: `${pct}%`,          color: pct >= 75 ? "green" : pct >= 50 ? "amber" : "red" },
                ].map(({ label, value, color }) => (
                  <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm">
                    <p className="text-xs text-slate-400 uppercase tracking-wide">{label}</p>
                    <p className={`text-2xl font-bold mt-1 ${color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-500 dark:text-red-400" : color === "amber" ? "text-amber-500" : ""}`}>{value}</p>
                  </div>
                ))}
              </div>

              {/* Printable area — attendance */}
              <div id="print-area">
                {/* Print header — visible only when printing */}
                <div className="print-only">
                  <div className="print-org">IPT Computer Center</div>
                  <div className="print-sub">
                    Attendance Report &nbsp;·&nbsp; {selectedStudent.name} &nbsp;·&nbsp; {selectedStudent.phone} &nbsp;·&nbsp; {selectedBatchName} &nbsp;·&nbsp; {toMonthLabel(selYear, selMonth)}
                  </div>
                </div>

                {/* Single attendance table — shown on screen AND printed */}
                <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
                  <div className="overflow-x-auto">
                    <table className="text-left border-collapse text-xs min-w-max w-full">
                      <thead>
                        <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700">
                          <th className="p-3 text-left font-bold text-slate-500 dark:text-zinc-400 uppercase text-xs tracking-wider min-w-[160px]">Student</th>
                          {workingDays.map((d) => (
                            <th key={d} className="p-2 text-center font-semibold text-slate-500 dark:text-zinc-400 min-w-[40px]">
                              <div>{shortLabel(d).split(" ")[0]}</div>
                              <div className="text-slate-400 dark:text-zinc-500 font-normal">{shortLabel(d).split(" ")[1]}</div>
                            </th>
                          ))}
                          <th className="p-3 text-center font-bold text-green-600 dark:text-green-400 min-w-[40px]">P</th>
                          <th className="p-3 text-center font-bold text-red-500 dark:text-red-400 min-w-[40px]">A</th>
                          <th className="p-3 text-center font-bold text-slate-400 min-w-[44px]">%</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-slate-100 dark:border-zinc-800">
                          <td className="p-3 font-semibold text-slate-800 dark:text-zinc-100">
                            {selectedStudent.name}
                            <br />
                            <span className="text-xs text-slate-400 font-normal">{selectedStudent.phone}</span>
                          </td>
                          {workingDays.map((d) => {
                            const st = getStatus(d);
                            return (
                              <td key={d} className="p-2 text-center">
                                {st === "Present"
                                  ? <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-green-100 dark:bg-green-500/15 text-green-600 dark:text-green-400 font-bold text-xs">P</span>
                                  : st === "Absent"
                                  ? <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-red-100 dark:bg-red-500/15 text-red-500 dark:text-red-400 font-bold text-xs">A</span>
                                  : <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-300 dark:text-zinc-600 text-xs">—</span>}
                              </td>
                            );
                          })}
                          <td className="p-3 text-center font-bold text-green-600 dark:text-green-400">{presentCount}</td>
                          <td className="p-3 text-center font-bold text-red-500 dark:text-red-400">{absentCount}</td>
                          <td className="p-3 text-center font-bold text-slate-700 dark:text-zinc-200">{pct}%</td>
                        </tr>
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-50 dark:bg-zinc-800/60 border-t-2 border-slate-200 dark:border-zinc-700">
                          <td colSpan={workingDays.length + 4} className="p-3 text-xs text-slate-500 dark:text-zinc-400 font-semibold">
                            Present: <span className="text-green-600 dark:text-green-400 font-bold">{presentCount}</span>
                            &nbsp;&nbsp;Absent: <span className="text-red-500 dark:text-red-400 font-bold">{absentCount}</span>
                            &nbsp;&nbsp;Working Days: <span className="font-bold">{workingDays.length}</span>
                            &nbsp;&nbsp;Attendance: <span className={`font-bold ${pct >= 75 ? "text-green-600 dark:text-green-400" : pct >= 50 ? "text-amber-500" : "text-red-500 dark:text-red-400"}`}>{pct}%</span>
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>

                {/* Print footer — visible only when printing */}
                <div className="print-only print-footer">
                  Printed from IPT Computer Center SMS Portal &nbsp;·&nbsp; {new Date().toLocaleDateString("en-GB", {day:"2-digit", month:"short", year:"numeric"})}
                </div>
              </div>
            </>
          )}

          {/* ── FEE REPORT OUTPUT ── */}
          {hasReport && activeTab === "fee" && (
            <>
              {!eligible ? (
                <div className="text-center py-10 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400 text-sm">
                  {selectedStudent.name} was not admitted yet in {targetLabel}.
                </div>
              ) : (
                <>
                  {/* Print button */}
                  <div className="flex items-center justify-between no-print">
                    <h3 className="font-bold text-slate-700 dark:text-zinc-200">
                      {selectedStudent.name} — Fee — {targetLabel}
                    </h3>
                    <button onClick={() => window.print()}
                      className="flex items-center gap-2 px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold rounded-lg shadow transition-colors">
                      <Printer size={15} /> Print Report
                    </button>
                  </div>

                  {/* Fee card (screen) */}
                  <div className="no-print bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-400 uppercase tracking-wider">Monthly Fee — {targetLabel}</p>
                      <p className="text-3xl font-bold text-slate-800 dark:text-zinc-100">Rs.{(selectedStudent.decidedFee || 0).toLocaleString()}</p>
                    </div>
                    <span className={`self-start sm:self-center inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border ${feeStatus === "Paid" ? "border-green-200 dark:border-green-500/20 bg-green-100 dark:bg-green-500/10 text-green-700 dark:text-green-400" : "border-red-200 dark:border-red-500/20 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"}`}>
                      {feeStatus === "Paid" ? <CheckCircle size={16} /> : <XCircle size={16} />} {feeStatus}
                    </span>
                  </div>

                  {/* Printable area — fee */}
                  <div id="print-area">
                    {/* Print header */}
                    <div className="print-only">
                      <div className="print-org">IPT Computer Center</div>
                      <div className="print-sub">
                        Fee Report &nbsp;·&nbsp; {selectedStudent.name} &nbsp;·&nbsp; {selectedStudent.phone} &nbsp;·&nbsp; {selectedBatchName} &nbsp;·&nbsp; {targetLabel}
                      </div>
                    </div>

                    {/* Print-only: fee table */}
                    <table className="print-only" style={{width:"60%"}}>
                      <thead>
                        <tr>
                          <th style={{textAlign:"left"}}>Field</th>
                          <th style={{textAlign:"left"}}>Details</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr><td>Student Name</td><td>{selectedStudent.name}</td></tr>
                        <tr><td>Phone</td><td>{selectedStudent.phone}</td></tr>
                        <tr><td>Batch</td><td>{selectedBatchName}</td></tr>
                        <tr><td>Admission Date</td><td>{selectedStudent.admissionDate ? new Date(selectedStudent.admissionDate).toLocaleDateString("en-GB", { day:"2-digit", month:"short", year:"numeric" }) : "—"}</td></tr>
                        <tr><td>Month</td><td>{targetLabel}</td></tr>
                        <tr><td>Monthly Fee</td><td>Rs.{(selectedStudent.decidedFee || 0).toLocaleString()}</td></tr>
                        <tr><td style={{fontWeight:"bold"}}>Status</td><td style={{fontWeight:"bold"}}>{feeStatus === "Paid" ? "✓ Paid" : "✗ Unpaid"}</td></tr>
                      </tbody>
                    </table>

                    {/* Print footer */}
                    <div className="print-only print-footer">
                      Printed from IPT Computer Center SMS Portal &nbsp;·&nbsp; {new Date().toLocaleDateString("en-GB", {day:"2-digit", month:"short", year:"numeric"})}
                    </div>
                  </div>
                </>
              )}
            </>
          )}

          {/* Empty state while no report generated */}
          {!hasReport && !reportLoading && (
            <div className="text-center py-16 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400 no-print">
              <Search size={36} className="mx-auto mb-3 opacity-40" />
              <p className="text-sm font-semibold">Select a month and click Generate Report</p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
