"use client";
import { useSession } from "next-auth/react";
import { useState, useEffect } from "react";
import Swal from "sweetalert2";
import { Calendar } from "lucide-react";
import { fetchBatches, fetchStudents, fetchAttendance, submitAttendance } from "@/lib/api";

export default function TeacherAttendance() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [students, setStudents] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [attendanceData, setAttendanceData] = useState({});

  useEffect(() => {
    if (!session?.user?.assignedBatches?.length || !token) return;
    fetchBatches(null, token).then((all) => {
      const mine = all.filter((b) => session.user.assignedBatches.includes(b._id));
      setBatches(mine);
    }).catch(console.error);
  }, [session, token]);

  useEffect(() => {
    if (!selectedBatch || !token) return;
    fetchStudents(selectedBatch, { activeOnly: true }, token).then((studentData) => {
      setStudents(studentData);
      fetchAttendance(selectedBatch, date, token).then((existing) => {
        const init = {};
        studentData.forEach((s) => {
          const match = existing.find((r) => r.studentId === s._id);
          init[s._id] = match ? match.status : "None";
        });
        setAttendanceData(init);
      });
    });
  }, [selectedBatch, date, token]);

  const handleSubmit = async () => {
    const toSubmit = Object.fromEntries(
      Object.entries(attendanceData).filter(([, v]) => v === "Present" || v === "Absent")
    );
    const presentCount = Object.values(toSubmit).filter((v) => v === "Present").length;
    const absentCount = Object.values(toSubmit).filter((v) => v === "Absent").length;

    const confirm = await Swal.fire({
      title: "Submit Attendance?",
      html: `<div style="text-align:center;color:#94a3b8;font-size:14px;margin-top:8px;"><div style="display:flex;justify-content:center;gap:16px;margin-top:10px;"><div style="background:#16a34a22;border:1px solid #16a34a55;border-radius:12px;padding:10px 18px;"><div style="font-size:22px;font-weight:bold;color:#4ade80;">${presentCount}</div><div style="font-size:11px;">Present</div></div><div style="background:#dc262622;border:1px solid #dc262655;border-radius:12px;padding:10px 18px;"><div style="font-size:22px;font-weight:bold;color:#f87171;">${absentCount}</div><div style="font-size:11px;">Absent</div></div></div><div style="margin-top:10px;font-size:12px;">📅 ${date}</div></div>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Submit", cancelButtonText: "Cancel",
      confirmButtonColor: "#3b82f6", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;
    try {
      await submitAttendance({ date, batchId: selectedBatch, attendance: toSubmit }, token);
      Swal.fire({ icon: "success", title: "Attendance Saved!", timer: 2000, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
  };

  const presentCount = Object.values(attendanceData).filter((v) => v === "Present").length;
  const absentCount = Object.values(attendanceData).filter((v) => v === "Absent").length;

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6 text-slate-900 dark:text-zinc-50">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><Calendar size={22} className="text-amber-500" /> Mark Attendance</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Only your assigned batches are shown.</p>
        </div>
        <div className="flex flex-wrap gap-3">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-500" />
          </div>
          <div className="w-56">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Batch</label>
            <select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-500">
              <option value="">-- Choose Batch --</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.timing})</option>)}
            </select>
          </div>
        </div>
      </div>
      {students.length > 0 && (
        <>
          <div className="flex gap-3 flex-wrap">
            <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400">● Present: {presentCount}</span>
            <span className="text-xs font-semibold px-3 py-1.5 rounded-full bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400">● Absent: {absentCount}</span>
          </div>
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
            <table className="w-full text-left border-collapse text-sm">
              <thead><tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-xs font-bold uppercase text-slate-400 tracking-wider"><th className="p-4">Student</th><th className="p-4 text-right">Attendance</th></tr></thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {students.map((s) => {
                  const cur = attendanceData[s._id] || "None";
                  return (
                    <tr key={s._id} className={`transition-colors ${cur === "Present" ? "bg-green-50/40 dark:bg-green-500/5" : cur === "Absent" ? "bg-red-50/40 dark:bg-red-500/5" : "hover:bg-slate-50/50 dark:hover:bg-zinc-800/30"}`}>
                      <td className="p-4 font-semibold">{s.name}<div className="text-xs text-slate-400">{s.phone}</div></td>
                      <td className="p-4 text-right">
                        <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-700 p-0.5 bg-slate-100 dark:bg-zinc-950 gap-0.5">
                          {["Present", "Absent", "None"].map((status) => (
                            <button key={status} type="button" onClick={() => setAttendanceData((prev) => ({ ...prev, [s._id]: status }))}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${cur === status ? `bg-white dark:bg-zinc-800 shadow-sm ${status === "Present" ? "text-green-500" : status === "Absent" ? "text-red-500" : "text-slate-500"}` : "text-slate-400"}`}>
                              {status}
                            </button>
                          ))}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <div className="p-4 bg-slate-50 dark:bg-zinc-900/50 border-t border-slate-200 dark:border-zinc-800 text-right">
              <button onClick={handleSubmit} className="px-5 py-2 bg-amber-500 hover:bg-amber-600 text-white font-bold text-sm rounded-xl transition-all">Commit Records</button>
            </div>
          </div>
        </>
      )}
      {!selectedBatch && <div className="text-center py-16 text-slate-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-sm">Select a date and batch to mark attendance</div>}
    </div>
  );
}
