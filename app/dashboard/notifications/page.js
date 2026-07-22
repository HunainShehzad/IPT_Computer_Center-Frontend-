"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { useSession } from "next-auth/react";
import {
  Bell, Plus, Pencil, Trash2, Search, Loader2, BellOff,
  ChevronLeft, ChevronRight, X, Send, Filter
} from "lucide-react";
import Swal from "sweetalert2";
import { fetchNotifications, createNotification, updateNotification, deleteNotification } from "@/lib/api";

// ─── Config ──────────────────────────────────────────────────────────────────

const PRIORITY_CONFIG = {
  low:    { label: "Low",    badge: "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400" },
  medium: { label: "Medium", badge: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300" },
  high:   { label: "High",   badge: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300" },
  urgent: { label: "Urgent", badge: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300" },
};

const EMPTY_FORM = {
  title: "", message: "", priority: "medium",
  audience: "all", recipients: [], expiryDate: "",
};
const PAGE_SIZE = 10;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function relativeTime(d) {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60) return "Just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const day = Math.floor(h / 24); if (day === 1) return "Yesterday";
  if (day < 7) return `${day}d ago`;
  return new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
}

function fmtDate(d) {
  return new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
}

function PriorityBadge({ priority }) {
  const cfg = PRIORITY_CONFIG[priority] || PRIORITY_CONFIG.medium;
  return (
    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wide ${cfg.badge}`}>
      {cfg.label}
    </span>
  );
}

// ─── Notification Form Modal ─────────────────────────────────────────────────

function NotificationModal({ editingId, initialForm, onClose, onSuccess }) {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [form, setForm]   = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const overlayRef = useRef(null);

  // Close on Escape key
  useEffect(() => {
    const handler = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [onClose]);

  // Lock body scroll while modal is open
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  // Click outside the card → close
  const handleOverlayClick = (e) => {
    if (e.target === overlayRef.current) onClose();
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!form.title.trim()) {
      return Swal.fire({
        icon: "warning", title: "Missing Title", text: "Please enter a title.",
        background: "#1e293b", color: "#f1f5f9", confirmButtonColor: "#3b82f6",
      });
    }
    if (!form.message.trim()) {
      return Swal.fire({
        icon: "warning", title: "Missing Message", text: "Please enter a message.",
        background: "#1e293b", color: "#f1f5f9", confirmButtonColor: "#3b82f6",
      });
    }

    const confirmed = await Swal.fire({
      title: editingId ? "Update Notification?" : "Publish Notification?",
      html: `<span style="color:#94a3b8;font-size:14px;">Title: <strong style="color:#f1f5f9;">${form.title}</strong><br/>Priority: <strong style="color:#f1f5f9;">${form.priority}</strong></span>`,
      icon: "question", showCancelButton: true,
      confirmButtonText: editingId ? "Update" : "Publish",
      cancelButtonText: "Cancel",
      confirmButtonColor: "#3b82f6", cancelButtonColor: "#64748b",
      background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirmed.isConfirmed) return;

    setSaving(true);
    try {
      const payload = {
        title:     form.title.trim(),
        message:   form.message.trim(),
        priority:  form.priority,
        audience:  form.audience,
        recipients: form.audience === "selected" ? form.recipients : [],
        expiryDate: form.expiryDate || null,
      };

      if (editingId) {
        await updateNotification(editingId, payload, token);
      } else {
        await createNotification(payload, token);
      }

      onClose();
      onSuccess();

      Swal.fire({
        icon: "success",
        title: editingId ? "Updated!" : "Published!",
        timer: 1800, timerProgressBar: true, showConfirmButton: false,
        background: "#1e293b", color: "#f1f5f9",
      });
    } catch (err) {
      Swal.fire({
        icon: "error", title: "Error", text: err.message,
        background: "#1e293b", color: "#f1f5f9", confirmButtonColor: "#3b82f6",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
    >
      <div
        className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2">
            <Send size={15} className="text-blue-500" />
            <h2 className="font-bold text-sm text-slate-800 dark:text-zinc-100">
              {editingId ? "Edit Notification" : "Create Notification"}
            </h2>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Modal body (scrollable) */}
        <div className="overflow-y-auto flex-1 px-6 py-5">
          <form id="notif-form" onSubmit={handleSubmit} className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
                Title <span className="text-red-400">*</span>
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="Notification title…"
                maxLength={200}
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <p className="text-[10px] text-slate-400 mt-0.5 text-right">{form.title.length}/200</p>
            </div>

            {/* Message */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
                Message <span className="text-red-400">*</span>
              </label>
              <textarea
                rows={4}
                value={form.message}
                onChange={(e) => setForm({ ...form, message: e.target.value })}
                placeholder="Full notification message…"
                className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none"
              />
            </div>

            {/* Priority / Audience / Expiry */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Priority</label>
                <select
                  value={form.priority}
                  onChange={(e) => setForm({ ...form, priority: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="low">Low</option>
                  <option value="medium">Medium</option>
                  <option value="high">High</option>
                  <option value="urgent">Urgent</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Audience</label>
                <select
                  value={form.audience}
                  onChange={(e) => setForm({ ...form, audience: e.target.value })}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">All Users</option>
                  <option value="selected">Selected Users</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
                  Expiry <span className="normal-case text-slate-300 dark:text-zinc-600">(optional)</span>
                </label>
                <input
                  type="date"
                  value={form.expiryDate}
                  onChange={(e) => setForm({ ...form, expiryDate: e.target.value })}
                  min={new Date().toISOString().split("T")[0]}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            </div>

            {/* Recipients (conditional) */}
            {form.audience === "selected" && (
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
                  Recipient IDs <span className="text-red-400">*</span>{" "}
                  <span className="normal-case text-slate-300 dark:text-zinc-600">(comma-separated)</span>
                </label>
                <input
                  type="text"
                  value={form.recipients.join(", ")}
                  onChange={(e) =>
                    setForm({ ...form, recipients: e.target.value.split(",").map((s) => s.trim()).filter(Boolean) })
                  }
                  placeholder="507f1f77bcf86cd799439011, …"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>
            )}
          </form>
        </div>

        {/* Modal footer — always visible */}
        <div className="shrink-0 px-6 py-4 border-t border-slate-100 dark:border-zinc-800 flex gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-2 rounded-lg border border-slate-200 dark:border-zinc-700 text-sm font-semibold text-slate-500 hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="notif-form"
            disabled={saving}
            className="flex-1 flex items-center justify-center gap-2 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg text-sm font-semibold transition-colors"
          >
            {saving ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
            {saving ? "Saving…" : editingId ? "Update" : "Publish"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AdminNotificationsPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [notifications, setNotifications] = useState([]);
  const [total, setTotal]                 = useState(0);
  const [page, setPage]                   = useState(1);
  const [loading, setLoading]             = useState(false);
  const [searchInput, setSearchInput]     = useState("");
  const [search, setSearch]               = useState("");

  // Modal state
  const [modalOpen, setModalOpen]   = useState(false);
  const [editingId, setEditingId]   = useState(null);
  const [modalForm, setModalForm]   = useState(EMPTY_FORM);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  // ── Data loading ──────────────────────────────────────────────────────────
  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = { page, limit: PAGE_SIZE, sort: "newest" };
      if (search) params.search = search;
      const data = await fetchNotifications(params, token);
      setNotifications(data.notifications || []);
      setTotal(data.pagination?.total || 0);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [token, page, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [search]);

  // Debounce search input
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  // ── Modal helpers ─────────────────────────────────────────────────────────
  const openNew = useCallback(() => {
    setEditingId(null);
    setModalForm(EMPTY_FORM);
    setModalOpen(true);
  }, []);

  const openEdit = useCallback((n) => {
    setEditingId(String(n._id));
    setModalForm({
      title:      n.title,
      message:    n.message,
      priority:   n.priority,
      audience:   n.audience,
      recipients: n.recipients || [],
      expiryDate: n.expiryDate
        ? new Date(n.expiryDate).toISOString().split("T")[0]
        : "",
    });
    setModalOpen(true);
  }, []);

  const closeModal = useCallback(() => {
    setModalOpen(false);
    setEditingId(null);
    setModalForm(EMPTY_FORM);
  }, []);

  // ── Delete ────────────────────────────────────────────────────────────────
  const handleDelete = async (id, title) => {
    const confirmed = await Swal.fire({
      title: "Delete Notification?",
      html: `<span style="color:#94a3b8;">Delete <strong style="color:#f87171;">"${title}"</strong>? This cannot be undone.</span>`,
      icon: "warning", showCancelButton: true,
      confirmButtonText: "Yes, Delete", cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626", cancelButtonColor: "#64748b",
      background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirmed.isConfirmed) return;
    try {
      await deleteNotification(String(id), token);
      load();
      Swal.fire({
        icon: "success", title: "Deleted!",
        timer: 1500, timerProgressBar: true, showConfirmButton: false,
        background: "#1e293b", color: "#f1f5f9",
      });
    } catch (err) {
      Swal.fire({
        icon: "error", title: "Error", text: err.message,
        background: "#1e293b", color: "#f1f5f9", confirmButtonColor: "#3b82f6",
      });
    }
  };

  return (
    <>
      {/* ── Notification form modal ── */}
      {modalOpen && (
        <NotificationModal
          editingId={editingId}
          initialForm={modalForm}
          onClose={closeModal}
          onSuccess={load}
        />
      )}

      <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50">

        {/* Header */}
        <div className="border-b border-slate-200 dark:border-zinc-800 pb-4 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
              <Bell size={22} className="text-blue-500" /> Notification Management
            </h1>
            <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
              Create and manage notifications for all users.
            </p>
          </div>
          <button
            onClick={openNew}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-xl transition-colors shadow-sm"
          >
            <Plus size={16} /> New Notification
          </button>
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search notifications…"
            className="w-full pl-9 pr-9 py-2 text-sm rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
          />
          {searchInput && (
            <button
              onClick={() => setSearchInput("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={12} />
            </button>
          )}
        </div>

        {/* Table */}
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-x-auto">
          {loading ? (
            <div className="flex items-center justify-center py-20 gap-3 text-slate-400">
              <Loader2 size={22} className="animate-spin text-blue-400" />
              <span className="text-sm">Loading…</span>
            </div>
          ) : notifications.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 gap-3 text-slate-400 dark:text-zinc-500">
              <div className="p-4 rounded-2xl bg-slate-100 dark:bg-zinc-800"><BellOff size={28} /></div>
              <p className="text-sm font-semibold">No notifications found.</p>
              <p className="text-xs">Create one using the button above.</p>
            </div>
          ) : (
            <table className="w-full min-w-[600px] text-sm text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
                  <th className="p-4">Title</th>
                  <th className="p-4">Priority</th>
                  <th className="p-4">Audience</th>
                  <th className="p-4">Created</th>
                  <th className="p-4">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
                {notifications.map((n) => (
                  <tr
                    key={n._id}
                    className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className="p-4 max-w-[260px]">
                      <p className="font-semibold text-slate-800 dark:text-zinc-100 line-clamp-1">{n.title}</p>
                      <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5 line-clamp-1">{n.message}</p>
                    </td>
                    <td className="p-4"><PriorityBadge priority={n.priority} /></td>
                    <td className="p-4">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                        n.audience === "all"
                          ? "bg-green-100 text-green-700 dark:bg-green-500/15 dark:text-green-400"
                          : "bg-violet-100 text-violet-700 dark:bg-violet-500/15 dark:text-violet-400"
                      }`}>
                        {n.audience === "all" ? "All Users" : `Selected (${n.recipients?.length ?? 0})`}
                      </span>
                    </td>
                    <td className="p-4 text-xs text-slate-500 dark:text-zinc-400 whitespace-nowrap">
                      {fmtDate(n.createdAt)}<br />
                      <span className="text-slate-300 dark:text-zinc-600">{relativeTime(n.createdAt)}</span>
                    </td>
                    <td className="p-4">
                      <div className="flex gap-2">
                        <button
                          onClick={() => openEdit(n)}
                          className="p-1.5 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400 hover:bg-blue-100 dark:hover:bg-blue-500/20 transition-colors"
                          title="Edit"
                        >
                          <Pencil size={14} />
                        </button>
                        <button
                          onClick={() => handleDelete(n._id, n.title)}
                          className="p-1.5 rounded-lg bg-red-50 dark:bg-red-500/10 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-500/20 transition-colors"
                          title="Delete"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination */}
        {!loading && total > PAGE_SIZE && (
          <div className="flex items-center justify-between text-sm text-slate-500 dark:text-zinc-400">
            <span>
              Showing {Math.min((page - 1) * PAGE_SIZE + 1, total)}–{Math.min(page * PAGE_SIZE, total)} of {total}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-2 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="font-semibold text-slate-700 dark:text-zinc-200">{page} / {totalPages}</span>
              <button
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-2 rounded-lg border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
