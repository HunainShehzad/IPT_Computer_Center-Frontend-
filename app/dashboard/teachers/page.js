"use client";
import { useState, useEffect, useRef } from "react";
import { useSession } from "next-auth/react";
import { UserPlus, Pencil, Trash2, Users, Camera, CreditCard } from "lucide-react";
import Swal from "sweetalert2";
import { useRouter } from "next/navigation";
import { fetchTeachers, createTeacher, updateTeacher, deleteTeacher, fetchBatches, uploadTeacherPhoto, deleteTeacherPhoto } from "@/lib/api";

const DEPARTMENTS = ["Computer Department", "Language Department", "Coaching Center", "English Language", "Coaching Department"];
const emptyForm = { name: "", email: "", phone: "", department: "", assignedBatches: [], username: "", status: "active", monthlySalary: "" };

export default function TeacherManagement() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const router = useRouter();

  const [teachers, setTeachers] = useState([]);

  const [batches, setBatches] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [loading, setLoading] = useState(false);
  const [uploadingFor, setUploadingFor] = useState(null);

  const loadTeachers = () => fetchTeachers(token).then(setTeachers).catch(console.error);

  useEffect(() => {
    if (!token) return;
    loadTeachers();
    fetchBatches(null, token).then(setBatches).catch(console.error);
  }, [token]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name || !form.email || !form.phone || !form.department || !form.username) {
      Swal.fire({ icon: "warning", title: "Missing Fields", text: "Please fill all required fields.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    const confirm = await Swal.fire({
      title: editingId ? "Update Teacher?" : "Create Teacher?",
      html: `<div style="text-align:left;font-size:14px;color:#94a3b8;line-height:1.9;margin-top:8px;"><div>👤 <strong style="color:#f1f5f9;">${form.name}</strong></div><div>📧 <strong style="color:#f1f5f9;">${form.email}</strong></div><div>🏫 <strong style="color:#f1f5f9;">${form.department}</strong></div>${!editingId ? '<div style="color:#60a5fa;margin-top:6px;">✉️ Login credentials will be emailed automatically.</div>' : ""}</div>`,
      icon: "question", showCancelButton: true,
      confirmButtonText: editingId ? "Update" : "Create & Send Email",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#3b82f6", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;

    setLoading(true);
    try {
      let data;
      // Coerce monthlySalary to a number (empty string → 0)
      const payload = {
        ...form,
        monthlySalary: form.monthlySalary !== "" ? Number(form.monthlySalary) : 0,
      };
      if (editingId) {
        data = await updateTeacher(editingId, payload, token);
      } else {
        data = await createTeacher(payload, token);
      }

      loadTeachers();
      setShowForm(false); setEditingId(null); setForm(emptyForm);
      Swal.fire({
        icon: "success",
        title: editingId ? "Teacher Updated!" : "Teacher Created!",
        html: editingId
          ? `<span style="color:#94a3b8;"><strong style="color:#60a5fa;">${form.name}</strong> updated successfully.</span>`
          : `<span style="color:#94a3b8;"><strong style="color:#60a5fa;">${form.name}</strong> created. Login credentials sent to <strong style="color:#60a5fa;">${form.email}</strong>.<br/>Temp Password: <strong style="color:#fbbf24;">${data.tempPassword || "—"}</strong></span>`,
        timer: editingId ? 2000 : 8000, timerProgressBar: true,
        background: "#1e293b", color: "#f1f5f9", confirmButtonColor: "#3b82f6",
      });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  const handleEdit = (teacher) => {
    setEditingId(teacher._id);
    setForm({
      name: teacher.name, email: teacher.email, phone: teacher.phone,
      department: teacher.department,
      assignedBatches: teacher.assignedBatches?.map((b) => b._id || b) || [],
      username: teacher.username, status: teacher.status,
      monthlySalary: teacher.monthlySalary ?? "",
    });
    setShowForm(true);
  };

  const handleDelete = async (id, name) => {
    const confirm = await Swal.fire({
      title: "Delete Teacher?",
      html: `<span style="color:#94a3b8;">Delete <strong style="color:#f87171;">${name}</strong>? This cannot be undone.</span>`,
      icon: "warning", showCancelButton: true, confirmButtonText: "Yes, Delete", cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;
    await deleteTeacher(id, token);
    loadTeachers();
    Swal.fire({ icon: "success", title: "Deleted!", timer: 1500, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
  };

  const toggleBatch = (bId) => {
    setForm((prev) => ({
      ...prev,
      assignedBatches: prev.assignedBatches.includes(bId)
        ? prev.assignedBatches.filter((b) => b !== bId)
        : [...prev.assignedBatches, bId],
    }));
  };

  const handlePhotoUpload = async (e, teacherId) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      Swal.fire({ icon: "warning", title: "Too Large", text: "Max 2MB.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      e.target.value = ""; return;
    }
    setUploadingFor(teacherId);
    const formData = new FormData();
    formData.append("picture", file);
    try {
      const data = await uploadTeacherPhoto(teacherId, formData, token);
      setTeachers((prev) => prev.map((t) => t._id === teacherId ? { ...t, profilePicture: data.profilePicture } : t));
      Swal.fire({ icon: "success", title: "Photo Updated!", timer: 1500, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message, confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setUploadingFor(null);
    e.target.value = "";
  };

  const handleDeletePhoto = async (teacherId, teacherName) => {
    const confirmed = await Swal.fire({
      title: "Remove Photo?",
      html: `<span style="color:#94a3b8;">Remove profile picture of <strong style="color:#f1f5f9;">${teacherName}</strong>?</span>`,
      icon: "warning", showCancelButton: true, confirmButtonText: "Remove", cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirmed.isConfirmed) return;
    try {
      await deleteTeacherPhoto(teacherId, token);
      setTeachers((prev) => prev.map((t) => t._id === teacherId ? { ...t, profilePicture: null } : t));
      Swal.fire({ icon: "success", title: "Photo Removed!", timer: 1500, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch {
      Swal.fire({ icon: "error", title: "Error", text: "Network error.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
  };

  // Handle Staff ID Card generation
  const handleStaffIdCard = (teacher) => {
    // Navigate to staff ID card page with teacher ID
    router.push(`/dashboard/staff-id-cards?id=${teacher._id}&name=${encodeURIComponent(teacher.name)}`);
  };

  return (
    <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><Users size={22} className="text-blue-500" /> Teacher Management</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Create, edit, and manage teacher accounts.</p>
        </div>
        <button onClick={() => { setShowForm(true); setEditingId(null); setForm(emptyForm); }}
          className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors shadow">
          <UserPlus size={16} /> Create Teacher
        </button>
      </div>

      {/* ── Create / Edit Teacher Modal ── */}
      {showForm && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 w-full max-w-xl rounded-2xl p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start mb-5">
              <div>
                <h2 className="font-bold text-lg flex items-center gap-2">
                  <UserPlus size={16} className="text-blue-500" />
                  {editingId ? "Edit Teacher" : "Create New Teacher"}
                </h2>
                <p className="text-sm text-slate-500 dark:text-zinc-400 mt-0.5">
                  {editingId ? "Update teacher details below." : "Fill in the details to create a new teacher account."}
                </p>
              </div>
              <button onClick={() => { setShowForm(false); setEditingId(null); setForm(emptyForm); }}
                className="text-slate-400 hover:text-red-500 font-bold text-lg transition-colors">✕</button>
            </div>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {[
                  { label: "Full Name", key: "name", placeholder: "Teacher name" },
                  { label: "Email", key: "email", placeholder: "email@example.com", type: "email" },
                  { label: "Phone", key: "phone", placeholder: "03xxxxxxxxx" },
                  { label: "Username", key: "username", placeholder: "teacher.username" },
                ].map(({ label, key, placeholder, type }) => (
                  <div key={key}>
                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">{label}</label>
                    <input type={type || "text"} value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}
                      placeholder={placeholder} className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500" />
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Department</label>
                  <select value={form.department} onChange={(e) => setForm({ ...form, department: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="">-- Select Department --</option>
                    {DEPARTMENTS.map((d) => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Status</label>
                  <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500">
                    <option value="active">Active</option>
                    <option value="inactive">Inactive</option>
                  </select>
                </div>
              </div>
              {/* ── Fixed Monthly Salary ── */}
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
                  Monthly Salary (Rs.) <span className="normal-case text-slate-300 dark:text-zinc-600">— fixed, used as default each month</span>
                </label>
                <input
                  type="number"
                  min="0"
                  value={form.monthlySalary}
                  onChange={(e) => setForm({ ...form, monthlySalary: e.target.value })}
                  placeholder="e.g. 25000"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-2">Assign Batches</label>
                <div className="flex flex-wrap gap-2">
                  {batches.map((b) => (
                    <button key={b._id} type="button" onClick={() => toggleBatch(b._id)}
                      className={`text-xs px-3 py-1.5 rounded-xl border font-semibold transition-colors ${form.assignedBatches.includes(b._id) ? "bg-blue-600 text-white border-blue-600" : "border-slate-200 dark:border-zinc-700 text-slate-500 dark:text-zinc-400 hover:border-blue-400"}`}>
                      {b.name}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => { setShowForm(false); setEditingId(null); setForm(emptyForm); }}
                  className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm font-semibold text-slate-500 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors">Cancel</button>
                <button type="submit" disabled={loading} className="flex-1 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-sm font-semibold transition-colors">
                  {loading ? "Saving..." : editingId ? "Update Teacher" : "Create Teacher"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm text-left border-collapse">
          <thead>
            <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              <th className="p-4">Photo</th><th className="p-4">Name</th><th className="p-4">Username</th><th className="p-4">Department</th><th className="p-4">Salary</th><th className="p-4">Batches</th><th className="p-4">Status</th><th className="p-4">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
            {teachers.length === 0 ? (
              <tr><td colSpan={8} className="p-8 text-center text-slate-400">No teachers yet. Create one above.</td></tr>
            ) : teachers.map((t) => (
              <tr key={t._id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                <td className="p-4">
                  <div className="relative w-10 h-10 group">
                    <div className="w-10 h-10 rounded-xl overflow-hidden bg-blue-100 dark:bg-blue-500/15 flex items-center justify-center text-sm font-bold text-blue-600 dark:text-blue-400">
                      {t.profilePicture ? <img src={t.profilePicture} alt={t.name} className="w-full h-full object-cover" /> : t.name?.charAt(0)?.toUpperCase()}
                    </div>
                    <label htmlFor={`photo-${t._id}`}
                      className="absolute inset-0 rounded-xl bg-black/50 hidden group-hover:flex items-center justify-center cursor-pointer">
                      {uploadingFor === t._id ? <span className="text-white text-xs">...</span> : <Camera size={12} className="text-white" />}
                    </label>
                    <input id={`photo-${t._id}`} type="file" accept="image/jpeg,image/jpg,image/png,image/webp" className="hidden" onChange={(e) => handlePhotoUpload(e, t._id)} />
                  </div>
                  {t.profilePicture && (
                    <button onClick={() => handleDeletePhoto(t._id, t.name)} className="text-xs text-red-400 hover:text-red-600 mt-1 block">✕</button>
                  )}
                </td>
                <td className="p-4"><div className="font-semibold">{t.name}</div><div className="text-xs text-slate-400">{t.email}</div></td>
                <td className="p-4 font-mono text-sm text-slate-600 dark:text-zinc-300">{t.username}</td>
                <td className="p-4 text-xs text-slate-500 dark:text-zinc-400">{t.department}</td>
                <td className="p-4 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                  {t.monthlySalary ? `Rs.${Number(t.monthlySalary).toLocaleString()}` : <span className="text-slate-300 dark:text-zinc-600 font-normal">—</span>}
                </td>
                <td className="p-4 text-xs text-slate-500 dark:text-zinc-400">{t.assignedBatches?.length || 0} batch(es)</td>
                <td className="p-4">
                  <span className={`text-xs px-2.5 py-1 rounded-full font-semibold ${t.status === "active" ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400" : "bg-slate-100 dark:bg-zinc-800 text-slate-500"}`}>{t.status}</span>
                </td>
                <td className="p-4">
                  <div className="flex gap-2">
                    <button onClick={() => handleEdit(t)} className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-100 transition-colors"><Pencil size={14} /></button>
                    <button onClick={() => handleStaffIdCard(t)} className="p-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-100 transition-colors" title="Generate Staff ID Card"><CreditCard size={14} /></button>
                    <button onClick={() => handleDelete(t._id, t.name)} className="p-1.5 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-100 transition-colors"><Trash2 size={14} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
