"use client";

import { useState, useEffect, useCallback } from "react";
import { useSession } from "next-auth/react";
import { Bell, Search, Loader2, BellOff, ChevronLeft, ChevronRight, X, Info, AlertTriangle, Zap, Trash2 } from "lucide-react";
import { fetchNotifications } from "@/lib/api";

const PRIORITY_CONFIG = {
  low:    { label: "Low",    badge: "bg-slate-100 text-slate-600 dark:bg-zinc-800 dark:text-zinc-400",          border: "border-l-slate-300",  icon: Info },
  medium: { label: "Medium", badge: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",         border: "border-l-blue-400",   icon: Info },
  high:   { label: "High",   badge: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300", border: "border-l-orange-400", icon: AlertTriangle },
  urgent: { label: "Urgent", badge: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",             border: "border-l-red-500",    icon: Zap },
};

function relativeTime(d) {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60)  return "Just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const day = Math.floor(h / 24); if (day === 1) return "Yesterday";
  if (day < 7) return `${day}d ago`;
  return new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
}
function fmtDate(d) { return new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" }); }
function fmtTime(d) { return new Date(d).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" }); }

const PAGE_SIZE = 8;

function NotifDetail({ notif, onClose }) {
  const cfg = PRIORITY_CONFIG[notif.priority] || PRIORITY_CONFIG.medium;
  const PIcon = cfg.icon;
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);
  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-lg bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-start gap-3">
          <span className={`p-2.5 rounded-xl shrink-0 ${cfg.badge}`}><PIcon size={18} /></span>
          <div className="flex-1 min-w-0">
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${cfg.badge}`}>{cfg.label} Priority</span>
            <h3 className="font-bold text-slate-900 dark:text-zinc-50 mt-1.5 leading-snug text-base">{notif.title}</h3>
          </div>
          <button onClick={onClose} className="shrink-0 text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"><X size={16} /></button>
        </div>
        <div className="px-5 py-4 space-y-4">
          <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">{notif.message}</p>
          <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-100 dark:border-zinc-800">
            <div><p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-0.5">Date</p><p className="text-xs text-slate-700 dark:text-zinc-300 font-medium">{fmtDate(notif.createdAt)}</p></div>
            <div><p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-0.5">Time</p><p className="text-xs text-slate-700 dark:text-zinc-300 font-medium">{fmtTime(notif.createdAt)}</p></div>
            {notif.createdByName && <div><p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-0.5">From</p><p className="text-xs text-slate-700 dark:text-zinc-300 font-medium">{notif.createdByName}</p></div>}
            <div><p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold mb-0.5">Received</p><p className="text-xs text-slate-700 dark:text-zinc-300 font-medium">{relativeTime(notif.createdAt)}</p></div>
          </div>
        </div>
        <div className="px-5 pb-4">
          <button onClick={onClose} className="w-full py-2.5 bg-amber-500 hover:bg-amber-600 text-white rounded-xl text-sm font-bold transition-colors">Close</button>
        </div>
      </div>
    </div>
  );
}

function NotifCard({ notif, onOpen, onDelete }) {
  const cfg = PRIORITY_CONFIG[notif.priority] || PRIORITY_CONFIG.medium;
  const PIcon = cfg.icon;
  return (
    <div className={`relative bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 border-l-4 ${cfg.border} rounded-2xl p-5 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all`}>
      <button onClick={(e) => { e.stopPropagation(); onDelete(notif._id); }} className="absolute top-3 right-3 p-1.5 rounded-lg text-slate-300 dark:text-zinc-600 hover:text-red-500 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10 transition-colors" title="Dismiss"><Trash2 size={13} /></button>
      <div onClick={() => onOpen(notif)} className="flex items-start gap-4 cursor-pointer select-none pr-6">
        <div className={`p-2.5 rounded-xl ${cfg.badge} shrink-0`}><PIcon size={16} /></div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-wide ${cfg.badge}`}>{cfg.label}</span>
            <span className="ml-auto text-xs text-slate-400 dark:text-zinc-500 shrink-0">{relativeTime(notif.createdAt)}</span>
          </div>
          <h3 className="mt-2 text-sm font-semibold leading-snug text-slate-700 dark:text-zinc-200">{notif.title}</h3>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1.5 leading-relaxed line-clamp-2">{notif.message}</p>
          <div className="flex items-center gap-4 mt-3 flex-wrap">
            <span className="text-[11px] text-slate-400 dark:text-zinc-500">📅 {fmtDate(notif.createdAt)}</span>
            <span className="text-[11px] text-slate-400 dark:text-zinc-500">🕐 {fmtTime(notif.createdAt)}</span>
            {notif.createdByName && <span className="text-[11px] text-slate-400 dark:text-zinc-500">👤 {notif.createdByName}</span>}
          </div>
          <p className="text-[10px] text-slate-300 dark:text-zinc-600 mt-1.5">Tap to read full message</p>
        </div>
      </div>
    </div>
  );
}

export default function TeacherNotificationsPage() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [notifications, setNotifications] = useState([]);
  const [total, setTotal]   = useState(0);
  const [page, setPage]     = useState(1);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(null);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const params = { page, limit: PAGE_SIZE, sort: "newest" };
      if (search) params.search = search;
      const data = await fetchNotifications(params, token);
      setNotifications(data.notifications || []);
      setTotal(data.pagination?.total || 0);
    } catch (err) { console.error(err); }
    finally { setLoading(false); }
  }, [token, page, search]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => { setPage(1); }, [search]);
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const handleDelete = (id) => {
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    setTotal((t) => Math.max(0, t - 1));
  };

  return (
    <>
      <div className="p-4 sm:p-6 space-y-6 text-slate-900 dark:text-zinc-50">
        {/* Header */}
        <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><Bell size={22} className="text-amber-500" /> Important Notifications</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">All notifications from Admin.</p>
        </div>

        {/* Search */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input type="text" value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="Search notifications…" className="w-full pl-9 pr-9 py-2.5 text-sm rounded-xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-400" />
          {searchInput && <button onClick={() => setSearchInput("")} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"><X size={12} /></button>}
        </div>

        {/* Cards */}
        {loading ? (
          <div className="flex items-center justify-center py-20 gap-3 text-slate-400"><Loader2 size={24} className="animate-spin text-amber-400" /><span className="text-sm">Loading notifications…</span></div>
        ) : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 gap-4 text-slate-400 dark:text-zinc-500">
            <div className="p-5 rounded-3xl bg-slate-100 dark:bg-zinc-800"><BellOff size={32} /></div>
            <p className="text-base font-semibold text-slate-600 dark:text-zinc-300">No notifications available.</p>
            <p className="text-sm">{search ? "Try clearing your search." : "You're all caught up!"}</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map((n) => (
              <NotifCard key={n._id} notif={n} onOpen={setSelected} onDelete={handleDelete} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && total > PAGE_SIZE && (
          <div className="flex items-center justify-between text-sm text-slate-500 dark:text-zinc-400 pt-2">
            <span>Showing {Math.min((page - 1) * PAGE_SIZE + 1, total)}–{Math.min(page * PAGE_SIZE, total)} of {total}</span>
            <div className="flex items-center gap-2">
              <button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1} className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"><ChevronLeft size={14} /></button>
              <span className="font-semibold text-slate-700 dark:text-zinc-200 min-w-[60px] text-center">{page} / {totalPages}</span>
              <button onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages} className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors"><ChevronRight size={14} /></button>
            </div>
          </div>
        )}
      </div>

      {selected && <NotifDetail notif={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
