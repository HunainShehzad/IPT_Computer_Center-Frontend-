"use client";
import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import Swal from "sweetalert2";
import { fetchBatches, fetchStudents, fetchAttendance, submitAttendance } from "@/lib/api";

export default function AttendancePage() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [students, setStudents] = useState([]);
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [attendanceData, setAttendanceData] = useState({});

  useEffect(() => {
    if (!token) return;
    fetchBatches("active", token).then((data) => setBatches(data)).catch(console.error);
  }, [token]);

  useEffect(() => {
    if (!selectedBatch || !token) return;
    fetchStudents(selectedBatch, { activeOnly: true }, token).then((studentData) => {
      setStudents(studentData);
      // Fetch attendance for all students in this batch (regardless of what batch their attendance records were created in)
      const studentIds = studentData.map(s => s._id);
      fetchAttendance(selectedBatch, date, token, studentIds).then((existingRecords) => {
        const initial = {};
        studentData.forEach((s) => {
          const match = existingRecords.find((r) => r.studentId === s._id);
          initial[s._id] = match ? match.status : "None";
        });
        setAttendanceData(initial);
      });
    });
  }, [selectedBatch, date, token]);

  const handleStatusChange = (studentId, status) => {
    setAttendanceData((prev) => ({ ...prev, [studentId]: status }));
  };

  const markAllPresent = () => {
    const updated = {};
    students.forEach((s) => { updated[s._id] = "Present"; });
    setAttendanceData(updated);
  };

  const markAllAbsent = () => {
    const updated = {};
    students.forEach((s) => { updated[s._id] = "Absent"; });
    setAttendanceData(updated);
  };

  const handleSubmitAttendance = async () => {
    if (!selectedBatch) {
      Swal.fire({ icon: "warning", title: "No Batch Selected", text: "Please select a batch first.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }

    const toSubmit = Object.fromEntries(
      Object.entries(attendanceData).filter(([, v]) => v === "Present" || v === "Absent")
    );

    const presentCount = Object.values(toSubmit).filter((s) => s === "Present").length;
    const absentCount = Object.values(toSubmit).filter((s) => s === "Absent").length;
    const noneCount = students.length - presentCount - absentCount;

    const confirm = await Swal.fire({
      title: "Submit Attendance?",
      html: `<div style="text-align:center;margin-top:8px;font-size:14px;color:#94a3b8;"><div style="display:flex;justify-content:center;gap:16px;margin-top:10px;flex-wrap:wrap;"><div style="background:#16a34a22;border:1px solid #16a34a55;border-radius:12px;padding:10px 18px;"><div style="font-size:22px;font-weight:bold;color:#4ade80;">${presentCount}</div><div style="font-size:11px;color:#86efac;">Present</div></div><div style="background:#dc262622;border:1px solid #dc262655;border-radius:12px;padding:10px 18px;"><div style="font-size:22px;font-weight:bold;color:#f87171;">${absentCount}</div><div style="font-size:11px;color:#fca5a5;">Absent</div></div><div style="background:#64748b22;border:1px solid #64748b55;border-radius:12px;padding:10px 18px;"><div style="font-size:22px;font-weight:bold;color:#94a3b8;">${noneCount}</div><div style="font-size:11px;color:#cbd5e1;">Not Marked</div></div></div><div style="margin-top:12px;font-size:12px;">📅 Date: <strong style="color:#f1f5f9;">${date}</strong></div></div>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Submit", cancelButtonText: "Cancel",
      confirmButtonColor: "#3b82f6", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;

    try {
      await submitAttendance({ date, batchId: selectedBatch, attendance: toSubmit }, token);
      Swal.fire({ icon: "success", title: "Attendance Saved!", html: `<span style="color:#94a3b8;">Records for <strong style="color:#60a5fa;">${date}</strong> saved successfully.</span>`, timer: 2200, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message || "Could not save attendance.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
  };

  const presentCount = Object.values(attendanceData).filter((v) => v === "Present").length;
  const absentCount = Object.values(attendanceData).filter((v) => v === "Absent").length;
  const noneCount = students.length - presentCount - absentCount;

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6 text-slate-900 dark:text-zinc-50">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between border-b border-slate-200 dark:border-zinc-800 pb-5 gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Attendance Grid</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400">Mark daily attendance — only active batches shown.</p>
        </div>
        <div className="flex flex-wrap gap-3 w-full md:w-auto">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Date</label>
            <input type="date" value={date} onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="w-full md:w-56">
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Select Batch</label>
            <select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500">
              <option value="">-- Choose Batch --</option>
              {batches.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.timing})</option>)}
            </select>
          </div>
        </div>
      </div>

      {students.length > 0 ? (
        <>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex gap-3">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400">● Present: {presentCount}</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400">● Absent: {absentCount}</span>
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 text-slate-500 dark:text-zinc-400">● None: {noneCount}</span>
            </div>
            <div className="flex gap-2">
              <button onClick={markAllPresent} className="text-xs px-3 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white font-semibold transition-colors">All Present</button>
              <button onClick={markAllAbsent} className="text-xs px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold transition-colors">All Absent</button>
            </div>
          </div>

          <div className="border border-slate-200 dark:border-zinc-800 rounded-2xl overflow-hidden bg-white dark:bg-zinc-900 shadow-sm">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase text-slate-400 dark:text-zinc-500 tracking-wider">
                  <th className="p-4">Student Name</th>
                  <th className="p-4 text-right">Mark Attendance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800 text-sm">
                {students.map((student) => {
                  const current = attendanceData[student._id] || "None";
                  return (
                    <tr key={student._id} className={`transition-colors ${current === "Present" ? "bg-green-50/40 dark:bg-green-500/5" : current === "Absent" ? "bg-red-50/40 dark:bg-red-500/5" : "hover:bg-slate-50/50 dark:hover:bg-zinc-800/30"}`}>
                      <td className="p-4"><div className="font-semibold">{student.name}</div><div className="text-xs text-slate-400 dark:text-zinc-500">{student.phone}</div></td>
                      <td className="p-4 text-right">
                        <div className="inline-flex rounded-xl border border-slate-200 dark:border-zinc-700 p-0.5 bg-slate-100 dark:bg-zinc-950 gap-0.5">
                          {["Present", "Absent", "None"].map((status) => (
                            <button key={status} type="button" onClick={() => handleStatusChange(student._id, status)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${current === status ? `bg-white dark:bg-zinc-800 shadow-sm ${status === "Present" ? "text-green-500" : status === "Absent" ? "text-red-500" : "text-slate-500 dark:text-zinc-300"}` : "text-slate-400 hover:text-slate-500"}`}>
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
            <div className="p-4 bg-slate-50 dark:bg-zinc-900/50 border-t border-slate-200 dark:border-zinc-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 dark:text-zinc-500">{students.length} students · {presentCount} present · {absentCount} absent · {noneCount} not marked</span>
              <button onClick={handleSubmitAttendance} className="px-5 py-2 bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm rounded-xl transition-all shadow-md shadow-blue-500/10">Commit Records</button>
            </div>
          </div>
        </>
      ) : (
        selectedBatch && <div className="text-center py-12 text-slate-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-xl">No students found in this batch.</div>
      )}

      {!selectedBatch && (
        <div className="text-center py-16 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl text-slate-400">
          <p className="text-sm font-semibold">Select a date and batch to start marking attendance</p>
        </div>
      )}
    </div>
  );
}
