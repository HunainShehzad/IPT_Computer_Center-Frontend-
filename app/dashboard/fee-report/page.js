"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { Search, CreditCard, CheckCircle, XCircle, Users, BookOpen } from "lucide-react";
import Swal from "sweetalert2";
import { fetchBatches, fetchStudents, fetchFees } from "@/lib/api";

function isEligible(admissionDate, monthLabel) {
  if (!admissionDate) return true;
  const d = new Date(monthLabel + " 1");
  const lastDay = new Date(d.getFullYear(), d.getMonth() + 1, 0);
  return new Date(admissionDate) <= lastDay;
}

export default function FeeReport() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const now = new Date();

  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [selectedMonth, setSelectedMonth] = useState(String(now.getMonth() + 1).padStart(2, "0"));
  const [selectedYear, setSelectedYear] = useState(String(now.getFullYear()));
  const [students, setStudents] = useState([]);
  const [feeRecords, setFeeRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const monthsList = ["January","February","March","April","May","June","July","August","September","October","November","December"].map((label, i) => ({ value: String(i + 1).padStart(2, "0"), label }));
  const yearsList = ["2024", "2025", "2026", "2027"];

  useEffect(() => {
    if (!token) return;
    fetchBatches(null, token).then((d) => setBatches(Array.isArray(d) ? d : [])).catch(console.error);
  }, [token]);

  const handleFetch = async () => {
    if (!selectedBatch) {
      Swal.fire({ icon: "warning", title: "No Batch Selected", text: "Please select a batch first.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    setLoading(true); setHasSearched(true); setStudents([]); setFeeRecords([]);
    try {
      const studentData = await fetchStudents(selectedBatch, { activeOnly: true }, token);
      const studentsArray = Array.isArray(studentData) ? studentData : [];
      setStudents(studentsArray);
      
      // Fetch fees for all students in this batch (regardless of what batch their fee records were created in)
      const studentIds = studentsArray.map(s => s._id);
      const feeData = await fetchFees(selectedBatch, token, studentIds);
      setFeeRecords(Array.isArray(feeData) ? feeData : []);
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message || "Failed to load fee report.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  const targetLabel = new Date(Number(selectedYear), Number(selectedMonth) - 1, 1).toLocaleString("en-US", { month: "short", year: "numeric" });
  const eligibleStudents = students.filter((s) => isEligible(s.admissionDate, targetLabel));
  const getFeeStatus = (studentId) => {
    const rec = feeRecords.find((r) => String(r.studentId) === String(studentId) && r.month === targetLabel);
    return rec ? rec.status : "Unpaid";
  };
  const paidCount = eligibleStudents.filter((s) => getFeeStatus(s._id) === "Paid").length;
  const unpaidCount = eligibleStudents.length - paidCount;
  const totalDue = eligibleStudents.reduce((sum, s) => { if (getFeeStatus(s._id) === "Unpaid") sum += s.decidedFee || 0; return sum; }, 0);
  const totalCollected = eligibleStudents.reduce((sum, s) => { if (getFeeStatus(s._id) === "Paid") sum += s.decidedFee || 0; return sum; }, 0);
  const batchName = batches.find((b) => b._id === selectedBatch)?.name || "";

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6 text-slate-900 dark:text-zinc-50">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><CreditCard size={22} className="text-emerald-500" /> Fee Report</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Select a batch and month to view who has paid and who hasn't.</p>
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
            {monthsList.map((m) => <option key={m.value} value={m.value}>{m.label}</option>)}
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Year</label>
          <select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900">
            {yearsList.map((y) => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <button onClick={handleFetch} disabled={loading} className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-bold rounded-lg text-sm transition-all flex items-center justify-center gap-2 shadow">
          <Search size={15} /> {loading ? "Loading..." : "Generate Report"}
        </button>
      </div>

      {hasSearched && !loading && (
        eligibleStudents.length === 0 ? (
          <div className="text-center py-16 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl"><BookOpen size={36} className="mx-auto mb-3 text-amber-400 opacity-70" /><p className="font-semibold text-sm text-slate-500 dark:text-zinc-400">No eligible students found for {targetLabel}.</p></div>
        ) : (
          <>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[
                { label: "Students", value: eligibleStudents.length, icon: Users, color: "blue" },
                { label: "Paid", value: paidCount, icon: CheckCircle, color: "green" },
                { label: "Unpaid", value: unpaidCount, icon: XCircle, color: "red" },
                { label: "Due", value: `Rs.${totalDue.toLocaleString()}`, icon: CreditCard, color: "amber" },
              ].map(({ label, value, icon: Icon, color }) => (
                <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
                  <div className={`p-2 rounded-xl ${color === "green" ? "bg-green-100 dark:bg-green-500/15" : color === "red" ? "bg-red-100 dark:bg-red-500/15" : color === "amber" ? "bg-amber-100 dark:bg-amber-500/15" : "bg-blue-100 dark:bg-blue-500/15"}`}>
                    <Icon size={18} className={`${color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-500 dark:text-red-400" : color === "amber" ? "text-amber-600 dark:text-amber-400" : "text-blue-600 dark:text-blue-400"}`} />
                  </div>
                  <div>
                    <p className="text-xs text-slate-400 uppercase tracking-wide">{label}</p>
                    <p className={`text-xl font-bold ${color === "green" ? "text-green-600 dark:text-green-400" : color === "red" ? "text-red-500 dark:text-red-400" : color === "amber" ? "text-amber-600 dark:text-amber-400" : ""}`}>{value}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
              <div className="px-5 py-3 bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-700 dark:text-zinc-200">{batchName} — {targetLabel}</span>
                <div className="flex gap-3 text-xs">
                  <span className="text-green-600 dark:text-green-400 font-semibold">Collected: Rs.{totalCollected.toLocaleString()}</span>
                  <span className="text-red-500 dark:text-red-400 font-semibold">Pending: Rs.{totalDue.toLocaleString()}</span>
                </div>
              </div>
              <table className="w-full text-left border-collapse text-sm">
                <thead><tr className="bg-slate-50/50 dark:bg-zinc-900/30 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase text-slate-400 tracking-wider"><th className="p-4">#</th><th className="p-4">Student Name</th><th className="p-4">Phone</th><th className="p-4">Admission</th><th className="p-4 text-center">Monthly Fee</th><th className="p-4 text-center">Status</th></tr></thead>
                <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                  {eligibleStudents.map((student, idx) => {
                    const status = getFeeStatus(student._id); const isPaid = status === "Paid";
                    return (
                      <tr key={student._id} className={`transition-colors ${isPaid ? "hover:bg-green-50/50 dark:hover:bg-green-500/5" : "hover:bg-red-50/50 dark:hover:bg-red-500/5"}`}>
                        <td className="p-4 text-slate-400 dark:text-zinc-500 font-medium">{idx + 1}</td>
                        <td className="p-4"><div className="font-semibold text-slate-800 dark:text-zinc-100">{student.name}</div><div className={`text-xs mt-0.5 font-medium ${student.status === "active" ? "text-green-500" : "text-red-400"}`}>{student.status === "active" ? "● Active" : "● Left"}</div></td>
                        <td className="p-4 text-slate-500 dark:text-zinc-400">{student.phone}</td>
                        <td className="p-4 text-slate-500 dark:text-zinc-400 text-xs">{student.admissionDate ? new Date(student.admissionDate).toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</td>
                        <td className="p-4 text-center font-semibold">Rs.{(student.decidedFee || 0).toLocaleString()}</td>
                        <td className="p-4 text-center"><span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border ${isPaid ? "border-green-200 dark:border-green-500/20 bg-green-100 dark:bg-green-500/10 text-green-700 dark:text-green-400" : "border-red-200 dark:border-red-500/20 bg-red-100 dark:bg-red-500/10 text-red-600 dark:text-red-400"}`}>{isPaid ? <CheckCircle size={12} /> : <XCircle size={12} />}{status}</span></td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot><tr className="bg-slate-50 dark:bg-zinc-800/60 border-t-2 border-slate-200 dark:border-zinc-700 text-xs font-bold"><td colSpan={4} className="p-4 text-slate-600 dark:text-zinc-300 uppercase tracking-wide">Total ({eligibleStudents.length} students)</td><td className="p-4 text-center text-slate-700 dark:text-zinc-200">Rs.{eligibleStudents.reduce((s, st) => s + (st.decidedFee || 0), 0).toLocaleString()}</td><td className="p-4 text-center"><span className="text-green-600 dark:text-green-400 mr-2">{paidCount} Paid</span><span className="text-red-500 dark:text-red-400">{unpaidCount} Unpaid</span></td></tr></tfoot>
              </table>
            </div>
          </>
        )
      )}

      {!hasSearched && (
        <div className="text-center py-20 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl"><CreditCard size={40} className="mx-auto mb-3 text-emerald-400 opacity-60" /><p className="font-semibold text-sm text-slate-500 dark:text-zinc-400">Select a batch and month, then click Generate Report</p></div>
      )}
    </div>
  );
}
