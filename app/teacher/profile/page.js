"use client";
import { useSession } from "next-auth/react";
import { useState, useEffect, useRef } from "react";
import { User, Lock, Eye, EyeOff, Camera, Trash2, Upload } from "lucide-react";
import Swal from "sweetalert2";
import { fetchCurrentTeacher, uploadTeacherPhoto, deleteTeacherPhoto, changePassword } from "@/lib/api";

export default function TeacherProfile() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const user = session?.user;

  const [teacherData, setTeacherData] = useState(null);
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!token) return;
    fetchCurrentTeacher(token)
      .then((d) => { if (!d.error) setTeacherData(d); })
      .catch(console.error);
  }, [token]);

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      Swal.fire({ icon: "warning", title: "Too Large", text: "Image must be under 2MB.", confirmButtonColor: "#f59e0b", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    const confirmed = await Swal.fire({
      title: "Upload Photo?",
      html: `<span style="color:#94a3b8;">Upload <strong style="color:#f1f5f9;">${file.name}</strong> as your profile picture?</span>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Yes, Upload", cancelButtonText: "Cancel",
      confirmButtonColor: "#f59e0b", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirmed.isConfirmed) { e.target.value = ""; return; }
    setUploadingPhoto(true);
    const formData = new FormData();
    formData.append("picture", file);
    try {
      const data = await uploadTeacherPhoto(teacherData._id, formData, token);
      setTeacherData((prev) => ({ ...prev, profilePicture: data.profilePicture }));
      Swal.fire({ icon: "success", title: "Photo Updated!", timer: 1800, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Upload Failed", text: err.message, confirmButtonColor: "#f59e0b", background: "#1e293b", color: "#f1f5f9" });
    }
    setUploadingPhoto(false);
    e.target.value = "";
  };

  const handleDeletePhoto = async () => {
    const confirmed = await Swal.fire({
      title: "Remove Photo?",
      html: `<span style="color:#94a3b8;">Your profile picture will be removed.</span>`,
      icon: "warning", showCancelButton: true, confirmButtonText: "Yes, Remove", cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirmed.isConfirmed) return;
    try {
      await deleteTeacherPhoto(teacherData._id, token);
      setTeacherData((prev) => ({ ...prev, profilePicture: null }));
      Swal.fire({ icon: "success", title: "Photo Removed!", timer: 1500, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch {
      Swal.fire({ icon: "error", title: "Error", text: "Failed to remove photo.", confirmButtonColor: "#f59e0b", background: "#1e293b", color: "#f1f5f9" });
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      Swal.fire({ icon: "warning", title: "Mismatch", text: "Passwords do not match.", confirmButtonColor: "#f59e0b", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    if (newPassword.length < 6) {
      Swal.fire({ icon: "warning", title: "Too Short", text: "Minimum 6 characters.", confirmButtonColor: "#f59e0b", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    const confirmed = await Swal.fire({
      title: "Change Password?",
      html: `<span style="color:#94a3b8;">This will update your login password immediately.</span>`,
      icon: "question", showCancelButton: true, confirmButtonText: "Yes, Change It", cancelButtonText: "Cancel",
      confirmButtonColor: "#f59e0b", cancelButtonColor: "#64748b", background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirmed.isConfirmed) return;
    setSaving(true);
    try {
      await changePassword(currentPassword, newPassword, token);
      setCurrentPassword(""); setNewPassword(""); setConfirmPassword("");
      setShowPasswordForm(false);
      Swal.fire({ icon: "success", title: "Password Changed!", timer: 2500, timerProgressBar: true, showConfirmButton: false, background: "#1e293b", color: "#f1f5f9" });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message, confirmButtonColor: "#f59e0b", background: "#1e293b", color: "#f1f5f9" });
    }
    setSaving(false);
  };

  const profilePic = teacherData?.profilePicture;
  const initials = user?.name?.charAt(0)?.toUpperCase();

  return (
    <div className="p-4 sm:p-6 max-w-2xl mx-auto space-y-6 text-slate-900 dark:text-zinc-50">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><User size={22} className="text-amber-500" /> My Profile</h1>
      </div>
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-5">
        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-5">
          <div className="relative flex-shrink-0">
            <div className="w-24 h-24 rounded-2xl overflow-hidden bg-amber-100 dark:bg-amber-500/15 flex items-center justify-center">
              {profilePic ? <img src={profilePic} alt="Profile" className="w-full h-full object-cover" /> : <span className="text-4xl font-bold text-amber-600 dark:text-amber-400">{initials}</span>}
            </div>
            <button onClick={() => fileInputRef.current?.click()} disabled={uploadingPhoto}
              className="absolute -bottom-2 -right-2 w-8 h-8 rounded-full bg-amber-500 hover:bg-amber-600 text-white flex items-center justify-center shadow-md transition-colors disabled:opacity-60">
              {uploadingPhoto ? <span className="text-xs">...</span> : <Camera size={14} />}
            </button>
            <input ref={fileInputRef} type="file" accept="image/jpeg,image/jpg,image/png,image/webp" className="hidden" onChange={handlePhotoSelect} />
          </div>
          <div className="flex-1 text-center sm:text-left">
            <div className="font-bold text-2xl">{user?.name}</div>
            <div className="text-sm text-amber-600 dark:text-amber-400 font-semibold mt-0.5">Teacher</div>
            <div className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5">{user?.email}</div>
            <div className="text-xs text-slate-400 dark:text-zinc-500">{user?.department}</div>
            <div className="flex gap-2 mt-3 justify-center sm:justify-start flex-wrap">
              <button onClick={() => fileInputRef.current?.click()} disabled={uploadingPhoto}
                className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-500/20 hover:bg-amber-100 dark:hover:bg-amber-500/20 transition-colors font-semibold disabled:opacity-50">
                <Upload size={12} /> {profilePic ? "Update Photo" : "Upload Photo"}
              </button>
              {profilePic && (
                <button onClick={handleDeletePhoto}
                  className="flex items-center gap-1.5 text-xs px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-500 dark:text-red-400 border border-red-200 dark:border-red-500/20 hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors font-semibold">
                  <Trash2 size={12} /> Remove Photo
                </button>
              )}
            </div>
            <p className="text-xs text-slate-400 dark:text-zinc-600 mt-1">Max 2MB · JPG, PNG, WebP</p>
          </div>
        </div>
        <div className="border-t border-slate-100 dark:border-zinc-800 pt-4 space-y-0">
          {[
            { label: "Email",           value: user?.email },
            { label: "Phone",           value: teacherData?.phone },
            { label: "Department",      value: user?.department },
            { label: "Username",        value: teacherData?.username },
            { label: "Status",          value: teacherData?.status },
            { label: "Assigned Batches", value: user?.assignedBatches?.length ? `${user.assignedBatches.length} batch(es)` : "None" },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between items-center py-3 border-b border-slate-100 dark:border-zinc-800 last:border-0">
              <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">{label}</span>
              <span className={`text-sm font-medium ${label === "Status" ? value === "active" ? "text-green-600 dark:text-green-400" : "text-red-500" : ""}`}>{value || "—"}</span>
            </div>
          ))}
        </div>
        <button onClick={() => setShowPasswordForm(!showPasswordForm)}
          className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-amber-200 dark:border-amber-500/20 text-amber-600 dark:text-amber-400 text-sm font-semibold hover:bg-amber-50 dark:hover:bg-amber-500/10 transition-colors">
          <Lock size={15} /> {showPasswordForm ? "Cancel" : "Change Password"}
        </button>
      </div>

      {showPasswordForm && (
        <div className="bg-white dark:bg-zinc-900 border border-amber-200 dark:border-amber-500/20 rounded-2xl p-6 shadow-sm">
          <h2 className="font-semibold text-sm uppercase tracking-wider text-amber-600 dark:text-amber-400 mb-5 flex items-center gap-2"><Lock size={14} /> Change Password</h2>
          <form onSubmit={handleChangePassword} className="space-y-4">
            {[
              { label: "Current Password", value: currentPassword, setter: setCurrentPassword, show: showCurrent, toggle: () => setShowCurrent(!showCurrent) },
              { label: "New Password",     value: newPassword,     setter: setNewPassword,     show: showNew,     toggle: () => setShowNew(!showNew)         },
              { label: "Confirm Password", value: confirmPassword, setter: setConfirmPassword, show: showConfirm, toggle: () => setShowConfirm(!showConfirm) },
            ].map(({ label, value, setter, show, toggle }) => (
              <div key={label}>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">{label}</label>
                <div className="relative">
                  <input type={show ? "text" : "password"} value={value} onChange={(e) => setter(e.target.value)}
                    className="w-full px-3 py-2 pr-10 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-amber-500"
                    placeholder="••••••••" required />
                  <button type="button" onClick={toggle} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-300">
                    {show ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            ))}
            <button type="submit" disabled={saving}
              className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 disabled:opacity-60 text-white font-semibold rounded-lg text-sm transition-colors">
              {saving ? "Updating..." : "Update Password"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
