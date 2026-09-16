"use client";
import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import Swal from "sweetalert2";
import { fetchBatches, fetchStudents, fetchFees, upsertFee } from "@/lib/api";

function parseYM(dateStr) {
  if (!dateStr) return null;
  const [y, m] = dateStr.split("-").map(Number);
  return { year: y, month: m };
}

function toMonthLabel({ year, month }) {
  return new Date(year, month - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
}

function buildMonthRange(from, to) {
  const months = [];
  let y = from.year; let m = from.month;
  while (y < to.year || (y === to.year && m <= to.month)) {
    months.push(toMonthLabel({ year: y, month: m }));
    m++; if (m > 12) { m = 1; y++; }
  }
  return months;
}

function isEligible(admissionDate, monthLabel) {
  if (!admissionDate) return true;
  const d = new Date(monthLabel);
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return new Date(admissionDate) <= lastDay;
}

export default function FeesPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [students, setStudents] = useState([]);
  const [feeRecords, setFeeRecords] = useState([]);

  useEffect(() => {
    if (!token) return;
    fetchBatches("active", token).then((d) => setBatches(d)).catch(console.error);
  }, [token]);

  useEffect(() => {
    if (!selectedBatch || !token) return;
    fetchStudents(selectedBatch, { activeOnly: true }, token).then((d) => {
      const studentData = Array.isArray(d) ? d : [];
      setStudents(studentData);
      // Fetch fees for all students in this batch (regardless of what batch their fee records were created in)
      const studentIds = studentData.map(s => s._id);
      fetchFees(selectedBatch, token, studentIds).then((feeData) => setFeeRecords(Array.isArray(feeData) ? feeData : []));
    });
  }, [selectedBatch, token]);

  const refreshFees = () => {
    const studentIds = students.map(s => s._id);
    return fetchFees(selectedBatch, token, studentIds).then((d) => setFeeRecords(Array.isArray(d) ? d : []));
  };

  const monthColumns = (() => {
    if (students.length === 0) return [];
    const now = new Date();
    const currentYM = { year: now.getFullYear(), month: now.getMonth() + 1 };
    let earliest = currentYM;
    students.forEach((s) => {
      if (!s.admissionDate) return;
      const ym = parseYM(s.admissionDate);
      if (!ym) return;
      if (ym.year < earliest.year || (ym.year === earliest.year && ym.month < earliest.month)) earliest = ym;
    });
    return buildMonthRange(earliest, currentYM);
  })();

  const getFeeStatus = (studentId, month) => {
    const rec = feeRecords.find((r) => String(r.studentId) === String(studentId) && r.month === month);
    return rec ? rec.status : "Unpaid";
  };

  const toggleFeeStatus = async (studentId, studentName, month, currentStatus) => {
    const nextStatus = currentStatus === "Paid" ? "Unpaid" : "Paid";
    const confirmed = await Swal.fire({
      title: `Mark as ${nextStatus}?`,
      html: `<div style="font-size:14px;color:#94a3b8;margin-top:8px;line-height:1.8;"><div>👤 <strong style="color:#f1f5f9;">${studentName}</strong></div><div>📅 <strong style="color:#f1f5f9;">${month}</strong></div><div>Status: <span style="color:${currentStatus === "Paid" ? "#4ade80" : "#fbbf24"};font-weight:bold;">${currentStatus}</span> → <span style="color:${nextStatus === "Paid" ? "#4ade80" : "#fbbf24"};font-weight:bold;">${nextStatus}</span></div></div>`,
      icon: "question", showCancelButton: true, confirmButtonText: `Mark ${nextStatus}`, cancelButtonText: "Cancel",
      confirmButtonColor: nextStatus === "Paid" ? "#16a34a" : "#d97706", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirmed.isConfirmed) return;
    try {
      await upsertFee({ studentId, batchId: selectedBatch, month, status: nextStatus }, token);
      refreshFees();
      Swal.fire({ icon: "success", title: nextStatus === "Paid" ? "Fee Paid ✓" : "Marked Unpaid", html: `<span style="color:#94a3b8;"><strong style="color:#60a5fa;">${studentName}</strong> — ${month} is now <strong style="color:${nextStatus === "Paid" ? "#4ade80" : "#fbbf24"};">${nextStatus}</strong>.</span>`, timer: 1800, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Update Failed", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
  };

  return (
    <div className="p-6 max-w-full text-slate-900 dark:text-zinc-50 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 dark:border-zinc-800 pb-5 gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Fees Ledger</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">Each student's fee months start from their admission month.</p>
        </div>
        <div className="w-full md:w-64">
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Select Batch</label>
          <select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            <option value="">-- Choose Batch --</option>
            {batches.map((b) => <option key={b._id} value={b._id}>{b.name}</option>)}
          </select>
        </div>
      </div>

      {students.length > 0 ? (
        <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
          <div className="overflow-x-auto">
            <table className="text-left border-collapse text-sm min-w-max w-full">
              <thead>
                <tr className="bg-slate-50 dark:bg-zinc-900/50 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase text-slate-400 tracking-wider">
                  <th className="p-4 min-w-[180px] sticky left-0 bg-slate-50 dark:bg-zinc-900/50 z-10">Student</th>
                  {monthColumns.map((m) => <th key={m} className="p-4 text-center min-w-[100px]">{m}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-zinc-800">
                {students.map((student) => (
                  <tr key={student._id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                    <td className="p-4 sticky left-0 bg-white dark:bg-zinc-900 z-10">
                      <div className="font-semibold">{student.name}</div>
                      <div className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5">Since {student.admissionDate ? new Date(student.admissionDate).toLocaleDateString("en-US", { month: "short", year: "numeric" }) : "—"}</div>
                    </td>
                    {monthColumns.map((month) => {
                      const eligible = isEligible(student.admissionDate, month);
                      if (!eligible) return <td key={month} className="p-4 text-center"><span className="text-slate-300 dark:text-zinc-700 text-xs font-medium">N/A</span></td>;
                      const status = getFeeStatus(student._id, month);
                      return (
                        <td key={month} className="p-4 text-center">
                          <button onClick={() => toggleFeeStatus(student._id, student.name, month, status)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all ${status === "Paid" ? "border-green-200 bg-green-500/10 text-green-600 dark:text-green-400 dark:border-green-500/20 hover:bg-green-500/20" : "border-amber-200 bg-amber-500/10 text-amber-600 dark:text-amber-400 dark:border-amber-500/20 hover:bg-amber-500/20"}`}>
                            {status}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        selectedBatch && <div className="text-center py-12 text-slate-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">No students found in this batch.</div>
      )}
    </div>
  );
}
