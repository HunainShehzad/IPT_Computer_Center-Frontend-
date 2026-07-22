"use client";

import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import Swal from "sweetalert2";
import { fetchBatches, createStudent } from "@/lib/api";

export default function RegisterStudents() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [batches, setBatches] = useState([]);
  const [selectedBatch, setSelectedBatch] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const today = new Date().toISOString().split("T")[0];
  const [admissionDate, setAdmissionDate] = useState(today);
  const [decidedFee, setDecidedFee] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetchBatches("active", token)
      .then((d) => setBatches(Array.isArray(d) ? d : d.batches || []))
      .catch(console.error);
  }, [token]);

  const resetForm = () => {
    setName(""); setPhone(""); setSelectedBatch(""); setDecidedFee(""); setAdmissionDate(today);
  };

  const handleRegisterStudent = async (e) => {
    e.preventDefault();
    if (!selectedBatch) { Swal.fire({ icon: "warning", title: "No Batch Selected", text: "Please select a batch before registering.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" }); return; }
    if (!name.trim() || !phone.trim()) { Swal.fire({ icon: "warning", title: "Missing Fields", text: "Please fill in student name and phone number.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" }); return; }
    if (Number(decidedFee) <= 0) { Swal.fire({ icon: "warning", title: "Invalid Fee", text: "Please enter a valid fee amount greater than 0.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" }); return; }

    const selectedBatchName = batches.find((b) => b._id === selectedBatch)?.name || "";
    const confirm = await Swal.fire({
      title: "Register Student?",
      html: `<div style="text-align:left;margin-top:8px;font-size:14px;color:#94a3b8;line-height:1.8;"><div>👤 <strong style="color:#f1f5f9;">Name:</strong> ${name}</div><div>📞 <strong style="color:#f1f5f9;">Phone:</strong> ${phone}</div><div>📚 <strong style="color:#f1f5f9;">Batch:</strong> ${selectedBatchName}</div><div>💰 <strong style="color:#f1f5f9;">Fee:</strong> Rs. ${decidedFee}</div><div>📅 <strong style="color:#f1f5f9;">Admission:</strong> ${admissionDate}</div></div>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Yes, Register", cancelButtonText: "Cancel",
      confirmButtonColor: "#3b82f6", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;

    setLoading(true);
    try {
      await createStudent({ name, phone, batchId: selectedBatch, admissionDate, decidedFee: Number(decidedFee) }, token);
      resetForm();
      Swal.fire({ icon: "success", title: "Student Registered!", html: `<span style="color:#94a3b8;"><strong style="color:#60a5fa;">${name}</strong> added to <strong style="color:#60a5fa;">${selectedBatchName}</strong>.</span>`, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9", timer: 2500, timerProgressBar: true, showConfirmButton: false });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Registration Failed", text: err.message || "Something went wrong.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  return (
    <div className="p-4 sm:p-6 text-slate-900 dark:text-zinc-50 flex items-start justify-center min-h-full">
      <div className="w-full max-w-xl space-y-6">
        <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
          <h1 className="text-2xl font-bold tracking-tight">New Admission</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Register a new student into an active batch.</p>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 shadow-sm rounded-2xl p-6">
          <form onSubmit={handleRegisterStudent} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Select Batch</label>
              <select value={selectedBatch} onChange={(e) => setSelectedBatch(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500">
                <option value="">-- Choose Batch --</option>
                {batches.map((b) => <option key={b._id} value={b._id}>{b.name} ({b.timing})</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Student Name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Enter full name"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Phone</label>
              <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="03xxxxxxxxx"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Admission Date</label>
                <input type="date" value={admissionDate} onChange={(e) => setAdmissionDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Monthly Fee</label>
                <input type="number" value={decidedFee} onChange={(e) => setDecidedFee(e.target.value)} placeholder="1500"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="w-full bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white py-2.5 rounded-lg text-sm font-semibold transition-colors">
              {loading ? "Saving..." : "Register Student"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
