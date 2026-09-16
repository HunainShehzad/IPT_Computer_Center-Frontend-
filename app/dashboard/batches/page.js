"use client";

import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { Pencil, Camera } from "lucide-react";
import Swal from "sweetalert2";
import {
  fetchBatches,
  createBatch,
  updateBatch,
  deleteBatch,
  fetchStudents,
  updateStudent,
  uploadStudentPhoto,
} from "@/lib/api";

export default function ManageBatches() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [batches, setBatches] = useState([]);
  const [name, setName] = useState("");
  const [timing, setTiming] = useState("");
  const [loading, setLoading] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedBatch, setSelectedBatch] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  // ── Batch Edit state ──────────────────────────────────────────────────────
  const [isEditBatchModalOpen, setIsEditBatchModalOpen] = useState(false);
  const [editingBatch, setEditingBatch] = useState(null);
  const [editBatchName, setEditBatchName] = useState("");
  const [editBatchTiming, setEditBatchTiming] = useState("");
  const [editBatchLoading, setEditBatchLoading] = useState(false);

  // ── Student Edit state ────────────────────────────────────────────────────
  const [editStudent, setEditStudent] = useState(null);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAdmissionDate, setEditAdmissionDate] = useState("");
  const [editDecidedFee, setEditDecidedFee] = useState("");
  const [editBatchId, setEditBatchId] = useState("");
  const [editLoading, setEditLoading] = useState(false);

  // ── Student photo state ───────────────────────────────────────────────────
  const [editPhotoFile, setEditPhotoFile] = useState(null);
  const [editPhotoPreview, setEditPhotoPreview] = useState(null);
  const [photoUploading, setPhotoUploading] = useState(false);
  const photoInputRef = useRef(null);

  // ─────────────────────────────────────────────────────────────────────────

  const loadBatches = async () => {
    try {
      const batchData = await fetchBatches(null, token);
      const batchArr = Array.isArray(batchData) ? batchData : batchData.batches || [];
      const batchesWithStudents = await Promise.all(
        batchArr.map(async (batch) => {
          const students = await fetchStudents(batch._id, null, token);
          return { ...batch, students, totalStudents: students.length };
        })
      );
      setBatches(batchesWithStudents);
    } catch (error) {
      console.error(error);
    }
  };

  useEffect(() => { if (token) loadBatches(); }, [token]);

  // Keep selectedBatch in sync after reload
  useEffect(() => {
    if (selectedBatch && batches.length > 0) {
      const fresh = batches.find((b) => b._id === selectedBatch._id);
      if (fresh) setSelectedBatch(fresh);
    }
  }, [batches]);

  // ── Create Batch ──────────────────────────────────────────────────────────
  const handleCreateBatch = async (e) => {
    e.preventDefault();
    if (!name.trim() || !timing.trim()) {
      Swal.fire({ icon: "warning", title: "Missing Fields", text: "Please fill in both Batch Name and Timing.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    const confirm = await Swal.fire({
      title: "Create New Batch?",
      html: `<div style="text-align:left;margin-top:8px;font-size:14px;color:#94a3b8;"><div style="margin-bottom:6px;">📚 <strong style="color:#f1f5f9;">Name:</strong> ${name}</div><div>🕐 <strong style="color:#f1f5f9;">Timing:</strong> ${timing}</div></div>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Yes, Create It", cancelButtonText: "Cancel",
      confirmButtonColor: "#3b82f6", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;
    setLoading(true);
    try {
      await createBatch({ name, timing, status: "active" }, token);
      setName(""); setTiming("");
      setIsCreateModalOpen(false);
      loadBatches();
      Swal.fire({ icon: "success", title: "Batch Created!", html: `<span style="color:#94a3b8;">Batch <strong style="color:#60a5fa;">${name}</strong> has been successfully added.</span>`, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9", timer: 2500, timerProgressBar: true, showConfirmButton: false });
    } catch (error) {
      Swal.fire({ icon: "error", title: "Failed", text: error.message || "Something went wrong.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  // ── Edit Batch ────────────────────────────────────────────────────────────
  const openEditBatchModal = (batch) => {
    setEditingBatch(batch);
    setEditBatchName(batch.name);
    setEditBatchTiming(batch.timing);
    setIsEditBatchModalOpen(true);
  };

  const closeEditBatchModal = () => {
    setIsEditBatchModalOpen(false);
    setEditingBatch(null);
    setEditBatchName("");
    setEditBatchTiming("");
  };

  const handleEditBatch = async (e) => {
    e.preventDefault();
    if (!editBatchName.trim() || !editBatchTiming.trim()) {
      Swal.fire({ icon: "warning", title: "Missing Fields", text: "Please fill in both Batch Name and Timing.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }

    // Check if anything actually changed
    if (editBatchName.trim() === editingBatch.name && editBatchTiming.trim() === editingBatch.timing) {
      Swal.fire({ icon: "info", title: "No Changes", text: "No changes were made to the batch.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }

    const confirm = await Swal.fire({
      title: "Update Batch?",
      html: `<div style="text-align:left;margin-top:8px;font-size:14px;color:#94a3b8;line-height:1.9;"><div>📚 <strong style="color:#f1f5f9;">Name:</strong> ${editBatchName.trim()}</div><div>🕐 <strong style="color:#f1f5f9;">Timing:</strong> ${editBatchTiming.trim()}</div></div>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Yes, Update", cancelButtonText: "Cancel",
      confirmButtonColor: "#3b82f6", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;

    setEditBatchLoading(true);
    try {
      await updateBatch(editingBatch._id, { name: editBatchName.trim(), timing: editBatchTiming.trim() }, token);
      closeEditBatchModal();
      await loadBatches();
      Swal.fire({ icon: "success", title: "Batch Updated!", html: `<span style="color:#94a3b8;">Batch <strong style="color:#60a5fa;">${editBatchName.trim()}</strong> has been updated successfully.</span>`, timer: 2500, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Update Failed", text: err.message || "Something went wrong.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setEditBatchLoading(false);
  };

  // ── Batch status update ───────────────────────────────────────────────────
  const handleUpdateBatchStatus = async (id, newStatus, batchName) => {
    const isCompleting = newStatus === "completed";
    const confirm = await Swal.fire({
      title: `Mark as ${isCompleting ? "Completed" : "Active"}?`,
      html: isCompleting
        ? `<span style="color:#94a3b8;">Batch <strong style="color:#f1f5f9;">${batchName}</strong> will be marked complete.<br/><span style="color:#fbbf24;">All active students in this batch will automatically be marked as <strong>Left</strong>.</span></span>`
        : `<span style="color:#94a3b8;">Batch <strong style="color:#f1f5f9;">${batchName}</strong> status will be updated to active.</span>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Yes, Update", cancelButtonText: "Cancel",
      confirmButtonColor: isCompleting ? "#eab308" : "#16a34a", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;
    try {
      const result = await updateBatch(id, { status: newStatus }, token);
      loadBatches();
      Swal.fire({
        icon: "success",
        title: isCompleting ? "Batch Completed!" : "Status Updated",
        html: isCompleting && result?.studentsUpdated > 0
          ? `<span style="color:#94a3b8;">${result.studentsUpdated} student(s) have been automatically marked as <strong style="color:#f87171;">Left</strong>.</span>`
          : `<span style="color:#94a3b8;">Batch is now marked as <strong style="color:#f1f5f9;">${newStatus}</strong>.</span>`,
        timer: 2500, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9",
      });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message || "Something went wrong.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
  };

  // ── Delete Batch ──────────────────────────────────────────────────────────
  const handleDeleteBatch = async (id, batchName) => {
    const confirm = await Swal.fire({
      title: "Delete Batch?",
      html: `<span style="color:#94a3b8;">Are you sure you want to delete <strong style="color:#f87171;">${batchName}</strong>? This cannot be undone.</span>`,
      icon: "warning", showCancelButton: true, confirmButtonText: "Yes, Delete", cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;
    await deleteBatch(id, token);
    setBatches((prev) => prev.filter((b) => b._id !== id));
    Swal.fire({ icon: "success", title: "Deleted!", text: `${batchName} has been removed.`, timer: 1800, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
  };

  // ── Student status toggle ─────────────────────────────────────────────────
  const handleUpdateStudentStatus = async (studentId, newStatus) => {
    await updateStudent(studentId, { status: newStatus }, token);
    loadBatches();
    Swal.fire({ icon: "success", title: newStatus === "active" ? "Marked Active" : "Marked as Left", timer: 1200, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
  };

  // ── Open / close Student Edit modal ──────────────────────────────────────
  const openEditModal = (student) => {
    setEditStudent(student);
    setEditName(student.name);
    setEditPhone(student.phone);
    setEditAdmissionDate(student.admissionDate || "");
    setEditDecidedFee(student.decidedFee || "");
    setEditBatchId(String(student.batchId));
    setEditPhotoFile(null);
    setEditPhotoPreview(student.photo || null);
  };

  const closeEditModal = () => {
    setEditStudent(null);
    setEditName(""); setEditPhone(""); setEditAdmissionDate(""); setEditDecidedFee("");
    setEditBatchId("");
    setEditPhotoFile(null);
    setEditPhotoPreview(null);
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  // ── Student photo file selection ──────────────────────────────────────────
  const handlePhotoSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      Swal.fire({ icon: "warning", title: "Invalid File", text: "Only JPEG, PNG, or WebP images are allowed.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      e.target.value = ""; return;
    }
    if (file.size > 2 * 1024 * 1024) {
      Swal.fire({ icon: "warning", title: "Too Large", text: "Image must be under 2MB.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      e.target.value = ""; return;
    }

    setEditPhotoFile(file);
    setEditPhotoPreview(URL.createObjectURL(file));
  };

  // ── Save Student Edit ─────────────────────────────────────────────────────
  const handleUpdateStudent = async (e) => {
    e.preventDefault();
    if (!editName.trim() || !editPhone.trim()) {
      Swal.fire({ icon: "warning", title: "Missing Fields", text: "Name and phone are required.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    if (Number(editDecidedFee) <= 0) {
      Swal.fire({ icon: "warning", title: "Invalid Fee", text: "Fee must be greater than 0.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }

    const selectedBatchName = batches.find((b) => b._id === editBatchId)?.name || "";
    const confirm = await Swal.fire({
      title: "Update Student?",
      html: `<div style="text-align:left;font-size:14px;color:#94a3b8;line-height:1.9;margin-top:8px;"><div>👤 <strong style="color:#f1f5f9;">Name:</strong> ${editName}</div><div>📞 <strong style="color:#f1f5f9;">Phone:</strong> ${editPhone}</div><div>📅 <strong style="color:#f1f5f9;">Admission:</strong> ${editAdmissionDate}</div><div>💰 <strong style="color:#f1f5f9;">Fee:</strong> Rs. ${editDecidedFee}</div><div>📚 <strong style="color:#f1f5f9;">Batch:</strong> ${selectedBatchName}</div></div>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Yes, Update", cancelButtonText: "Cancel",
      confirmButtonColor: "#3b82f6", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;

    setEditLoading(true);
    try {
      // 1. Update student fields (including batchId)
      await updateStudent(editStudent._id, {
        name: editName,
        phone: editPhone,
        admissionDate: editAdmissionDate,
        decidedFee: Number(editDecidedFee),
        batchId: editBatchId,
      }, token);

      // 2. Upload new photo only if the user selected one
      if (editPhotoFile) {
        setPhotoUploading(true);
        const formData = new FormData();
        formData.append("photo", editPhotoFile);
        await uploadStudentPhoto(editStudent._id, formData, token);
        setPhotoUploading(false);
      }

      closeEditModal();
      await loadBatches();
      Swal.fire({ icon: "success", title: "Student Updated!", html: `<span style="color:#94a3b8;"><strong style="color:#60a5fa;">${editName}</strong>'s data has been updated successfully.</span>`, timer: 2000, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch (err) {
      setPhotoUploading(false);
      Swal.fire({ icon: "error", title: "Update Failed", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setEditLoading(false);
  };

  // ─────────────────────────────────────────────────────────────────────────

  return (
    <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Batch Management</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Create and manage batches with students.</p>
        </div>
        <button
          onClick={() => setIsCreateModalOpen(true)}
          className="flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2.5 rounded-xl shadow transition-colors"
        >
          + Create Batch
        </button>
      </div>

      {/* ── Batch Table ── */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              <th className="p-4">Batch</th><th className="p-4">Timing</th><th className="p-4">Students</th><th className="p-4">Status</th><th className="p-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
            {batches.length === 0 ? (
              <tr><td colSpan={5} className="p-8 text-center text-slate-400 dark:text-zinc-500">No batches found.</td></tr>
            ) : batches.map((batch) => (
              <tr key={batch._id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                <td className="p-4 font-semibold">{batch.name}</td>
                <td className="p-4 text-slate-500 dark:text-zinc-400">{batch.timing}</td>
                <td className="p-4">
                  <button onClick={() => { setSelectedBatch(batch); setIsModalOpen(true); }} className="text-xs bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg transition-colors">
                    View ({batch.totalStudents})
                  </button>
                </td>
                <td className="p-4">
                  <span className={`text-xs px-3 py-1 rounded-full font-semibold ${batch.status === "active" ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400" : "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400"}`}>
                    {batch.status}
                  </span>
                </td>
                <td className="p-4">
                  <div className="flex gap-2 flex-wrap">
                    {/* ── NEW: Edit Batch button ── */}
                    <button
                      onClick={() => openEditBatchModal(batch)}
                      className="flex items-center gap-1 text-xs bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 border border-blue-200 dark:border-blue-500/20 px-2.5 py-1.5 rounded-lg transition-colors font-semibold"
                    >
                      <Pencil size={11} /> Edit
                    </button>
                    <button onClick={() => handleUpdateBatchStatus(batch._id, "active", batch.name)} className="text-xs bg-green-600 hover:bg-green-700 text-white px-2 py-1 rounded-lg transition-colors">Active</button>
                    <button onClick={() => handleUpdateBatchStatus(batch._id, "completed", batch.name)} className="text-xs bg-amber-500 hover:bg-amber-600 text-white px-2 py-1 rounded-lg transition-colors">Complete</button>
                    <button onClick={() => handleDeleteBatch(batch._id, batch.name)} className="text-xs bg-red-600 hover:bg-red-700 text-white px-2 py-1 rounded-lg transition-colors">Delete</button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* ── Create Batch Modal ── */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-start mb-5">
              <div>
                <h2 className="font-bold text-lg">Create Batch</h2>
                <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Fill in the details to add a new batch.</p>
              </div>
              <button onClick={() => { setIsCreateModalOpen(false); setName(""); setTiming(""); }} className="text-slate-400 hover:text-red-500 font-bold text-lg transition-colors">✕</button>
            </div>
            <form onSubmit={handleCreateBatch} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Batch Name</label>
                <input className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. Batch A" value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Timing</label>
                <input className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="e.g. 9:00 AM" value={timing} onChange={(e) => setTiming(e.target.value)} />
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => { setIsCreateModalOpen(false); setName(""); setTiming(""); }} className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm font-semibold text-slate-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-sm font-semibold transition-colors">{loading ? "Saving..." : "Add Batch"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Edit Batch Modal (NEW) ── */}
      {isEditBatchModalOpen && editingBatch && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <div className="flex justify-between items-start mb-5">
              <div>
                <h2 className="font-bold text-lg flex items-center gap-2"><Pencil size={16} className="text-blue-500" /> Edit Batch</h2>
                <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Update the batch name or timing.</p>
              </div>
              <button onClick={closeEditBatchModal} className="text-slate-400 hover:text-red-500 font-bold text-lg transition-colors">✕</button>
            </div>
            <form onSubmit={handleEditBatch} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Batch Name</label>
                <input
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. Batch A"
                  value={editBatchName}
                  onChange={(e) => setEditBatchName(e.target.value)}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Timing</label>
                <input
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="e.g. 9:00 AM"
                  value={editBatchTiming}
                  onChange={(e) => setEditBatchTiming(e.target.value)}
                />
              </div>
              <div className="flex gap-3 pt-1">
                <button type="button" onClick={closeEditBatchModal} className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm font-semibold text-slate-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors">Cancel</button>
                <button type="submit" disabled={editBatchLoading} className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-sm font-semibold transition-colors">{editBatchLoading ? "Saving..." : "Save Changes"}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── View Students Modal ── */}
      {isModalOpen && selectedBatch && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 w-full max-w-md rounded-2xl p-5 shadow-2xl">
            <div className="flex justify-between items-start mb-4">
              <div>
                <h2 className="font-bold text-lg">{selectedBatch.name}</h2>
                <p className="text-sm text-slate-500 dark:text-zinc-400">Total Students: {selectedBatch.students.length}</p>
              </div>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-red-500 font-bold text-lg transition-colors">✕</button>
            </div>
            <div className="max-h-[400px] overflow-y-auto space-y-3">
              {selectedBatch.students.length > 0 ? selectedBatch.students.map((s, i) => (
                <div key={s._id} className="p-3 border border-slate-200 dark:border-zinc-700 rounded-xl space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    {/* Student photo thumbnail */}
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      <div className="w-9 h-9 rounded-lg overflow-hidden bg-blue-100 dark:bg-blue-500/15 flex items-center justify-center text-xs font-bold text-blue-600 dark:text-blue-400 flex-shrink-0">
                        {s.photo
                          ? <img src={s.photo} alt={s.name} className="w-full h-full object-cover" />
                          : s.name?.charAt(0)?.toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm">{i + 1}. {s.name}</p>
                        <p className="text-xs text-slate-400 dark:text-zinc-500">{s.phone}</p>
                        <p className="text-xs text-slate-400 dark:text-zinc-500">Admission: {s.admissionDate || "—"} · Fee: Rs.{s.decidedFee?.toLocaleString() || "—"}</p>
                        <span className={`text-xs mt-0.5 inline-block font-semibold ${s.status === "active" ? "text-green-500" : "text-red-400"}`}>{s.status === "active" ? "● Active" : "● Left"}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => { setIsModalOpen(false); openEditModal(s); }}
                      className="flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 border border-blue-200 dark:border-blue-500/20 transition-colors font-semibold flex-shrink-0"
                    >
                      <Pencil size={11} /> Edit
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <button onClick={() => handleUpdateStudentStatus(s._id, "active")} className={`text-xs px-3 py-1 rounded-lg transition-colors ${s.status === "active" ? "bg-green-600 text-white" : "bg-slate-100 dark:bg-zinc-800 hover:bg-green-100 dark:hover:bg-green-500/10"}`}>Active</button>
                    <button onClick={() => handleUpdateStudentStatus(s._id, "left")} className={`text-xs px-3 py-1 rounded-lg transition-colors ${s.status === "left" ? "bg-red-600 text-white" : "bg-slate-100 dark:bg-zinc-800 hover:bg-red-100 dark:hover:bg-red-500/10"}`}>Left</button>
                  </div>
                </div>
              )) : <p className="text-sm text-slate-400 dark:text-zinc-500 text-center py-6">No students found</p>}
            </div>
          </div>
        </div>
      )}

      {/* ── Student Edit Modal (updated with batch dropdown + photo) ── */}
      {editStudent && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 w-full max-w-md rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-5">
              <div>
                <h2 className="font-bold text-lg flex items-center gap-2"><Pencil size={16} className="text-blue-500" /> Edit Student</h2>
                <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">Update incorrect student data below.</p>
              </div>
              <button onClick={() => { closeEditModal(); setIsModalOpen(true); }} className="text-slate-400 hover:text-red-500 font-bold text-lg transition-colors">✕</button>
            </div>
            <form onSubmit={handleUpdateStudent} className="space-y-4">

              {/* ── Photo section ── */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2">Student Photo</label>
                <div className="flex items-center gap-4">
                  {/* Preview */}
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-blue-100 dark:bg-blue-500/15 flex items-center justify-center text-xl font-bold text-blue-600 dark:text-blue-400 flex-shrink-0">
                    {editPhotoPreview
                      ? <img src={editPhotoPreview} alt="Preview" className="w-full h-full object-cover" />
                      : editStudent.name?.charAt(0)?.toUpperCase()}
                  </div>
                  <div className="flex-1">
                    <label
                      htmlFor="student-photo-input"
                      className="flex items-center gap-2 cursor-pointer text-xs px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800 hover:bg-slate-100 dark:hover:bg-zinc-700 transition-colors font-semibold text-slate-600 dark:text-zinc-300 w-fit"
                    >
                      <Camera size={13} />
                      {editPhotoPreview ? "Change Photo" : "Upload Photo"}
                    </label>
                    <input
                      id="student-photo-input"
                      ref={photoInputRef}
                      type="file"
                      accept="image/jpeg,image/jpg,image/png,image/webp"
                      className="hidden"
                      onChange={handlePhotoSelect}
                    />
                    <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">JPEG, PNG, or WebP · Max 2MB</p>
                    {editPhotoFile && (
                      <p className="text-xs text-blue-500 mt-0.5">New photo selected: {editPhotoFile.name}</p>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Student Name</label>
                <input value={editName} onChange={(e) => setEditName(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="Full name" />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Phone</label>
                <input value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="03xxxxxxxxx" />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Admission Date</label>
                  <input type="date" value={editAdmissionDate} onChange={(e) => setEditAdmissionDate(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Monthly Fee</label>
                  <input type="number" value={editDecidedFee} onChange={(e) => setEditDecidedFee(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" placeholder="1500" />
                </div>
              </div>

              {/* ── Batch dropdown (NEW) ── */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Batch</label>
                <select
                  value={editBatchId}
                  onChange={(e) => setEditBatchId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">-- Select Batch --</option>
                  {batches.map((b) => (
                    <option key={b._id} value={b._id}>{b.name} ({b.timing})</option>
                  ))}
                </select>
              </div>

              <div className="flex gap-3 pt-1">
                <button type="button" onClick={() => { closeEditModal(); setIsModalOpen(true); }} className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm font-semibold text-slate-500 dark:text-zinc-400 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors">Cancel</button>
                <button type="submit" disabled={editLoading || photoUploading} className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-sm font-semibold transition-colors">
                  {(editLoading || photoUploading) ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
