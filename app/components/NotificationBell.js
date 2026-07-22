"use client";

import { useState, useEffect, useRef, useCallback } from "react";
import { Bell, ExternalLink, Loader2, BellOff, Info, AlertTriangle, Zap, X } from "lucide-react";
import Link from "next/link";
import { fetchNotifications } from "@/lib/api";

// ── Priority config ────────────────────────────────────────────────────────────
const PRIORITY = {
  low:    { label: "Low",    dot: "bg-slate-400",  badge: "bg-slate-100 text-slate-600 dark:bg-zinc-700 dark:text-zinc-300",        icon: Info },
  medium: { label: "Medium", dot: "bg-blue-500",   badge: "bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300",       icon: Info },
  high:   { label: "High",   dot: "bg-orange-500", badge: "bg-orange-100 text-orange-700 dark:bg-orange-500/20 dark:text-orange-300",icon: AlertTriangle },
  urgent: { label: "Urgent", dot: "bg-red-500",    badge: "bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-300",           icon: Zap },
};

function relativeTime(d) {
  const s = Math.floor((Date.now() - new Date(d)) / 1000);
  if (s < 60)  return "Just now";
  const m = Math.floor(s / 60); if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60); if (h < 24) return `${h}h ago`;
  const day = Math.floor(h / 24); if (day === 1) return "Yesterday";
  if (day < 7) return `${day}d ago`;
  return new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short" });
}

function formatDateTime(d) {
  return {
    date: new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "long", year: "numeric" }),
    time: new Date(d).toLocaleTimeString("en-PK", { hour: "2-digit", minute: "2-digit" }),
  };
}

// ── Detail modal ───────────────────────────────────────────────────────────────
function NotifDetail({ notif, onClose }) {
  const p = PRIORITY[notif.priority] || PRIORITY.medium;
  const PIcon = p.icon;
  const { date, time } = formatDateTime(notif.createdAt);

  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm" onClick={onClose}>
      <div className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-700 overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-zinc-800 flex items-start gap-3">
          <span className={`p-2 rounded-xl shrink-0 ${p.badge}`}><PIcon size={16} /></span>
          <div className="flex-1 min-w-0">
            <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md ${p.badge}`}>{p.label} Priority</span>
            <h3 className="font-bold text-slate-900 dark:text-zinc-50 mt-1 leading-snug text-sm">{notif.title}</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600 dark:hover:text-zinc-200 transition-colors p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-zinc-800"><X size={15} /></button>
        </div>
        <div className="px-5 py-4 space-y-3">
          <p className="text-sm text-slate-700 dark:text-zinc-300 leading-relaxed whitespace-pre-wrap">{notif.message}</p>
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-slate-100 dark:border-zinc-800">
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Date</p>
              <p className="text-xs text-slate-700 dark:text-zinc-300 font-medium mt-0.5">{date}</p>
            </div>
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Time</p>
              <p className="text-xs text-slate-700 dark:text-zinc-300 font-medium mt-0.5">{time}</p>
            </div>
            {notif.createdByName && (
              <div>
                <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">From</p>
                <p className="text-xs text-slate-700 dark:text-zinc-300 font-medium mt-0.5">{notif.createdByName}</p>
              </div>
            )}
            <div>
              <p className="text-[10px] text-slate-400 uppercase tracking-wider font-semibold">Received</p>
              <p className="text-xs text-slate-700 dark:text-zinc-300 font-medium mt-0.5">{relativeTime(notif.createdAt)}</p>
            </div>
          </div>
        </div>
        <div className="px-5 pb-4">
          <button onClick={onClose} className="w-full py-2 bg-slate-100 dark:bg-zinc-800 hover:bg-slate-200 dark:hover:bg-zinc-700 rounded-xl text-sm font-semibold text-slate-600 dark:text-zinc-300 transition-colors">Close</button>
        </div>
      </div>
    </div>
  );
}

// ── Notification row in dropdown ───────────────────────────────────────────────
function NotifRow({ notif, onOpen }) {
  const p = PRIORITY[notif.priority] || PRIORITY.medium;
  const { date, time } = formatDateTime(notif.createdAt);
  return (
    <button
      onClick={() => onOpen(notif)}
      className="w-full text-left px-4 py-3 border-b border-slate-100 dark:border-zinc-800 last:border-0 hover:bg-slate-50 dark:hover:bg-zinc-800/60 transition-colors"
    >
      <div className="flex items-start gap-3">
        <span className={`mt-1.5 w-2 h-2 rounded-full shrink-0 ${p.dot}`} />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-md uppercase tracking-wide ${p.badge}`}>{p.label}</span>
            <span className="text-xs text-slate-400 dark:text-zinc-500 ml-auto shrink-0">{relativeTime(notif.createdAt)}</span>
          </div>
          <p className="text-sm mt-1 leading-snug line-clamp-1 font-semibold text-slate-800 dark:text-zinc-100">{notif.title}</p>
          <p className="text-xs text-slate-400 dark:text-zinc-500 mt-0.5 line-clamp-1">{notif.message}</p>
          <p className="text-[10px] text-slate-300 dark:text-zinc-600 mt-1">{date} · {time}</p>
        </div>
      </div>
    </button>
  );
}

// ── Main bell component ────────────────────────────────────────────────────────
export default function NotificationBell({ token, role = "admin" }) {
  const [open, setOpen]               = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading]         = useState(false);
  const [selected, setSelected]       = useState(null);
  const dropdownRef = useRef(null);
  const pollRef     = useRef(null);
  const viewAllHref = role === "admin" ? "/dashboard/notifications" : "/teacher/notifications";

  // ── Load ─────────────────────────────────────────────────────────────────
  const load = useCallback(async (silent = false) => {
    if (!token) return;
    if (!silent) setLoading(true);
    try {
      const data = await fetchNotifications({ limit: 15, sort: "newest" }, token);
      setNotifications(data.notifications || []);
    } catch { /* silent fail */ }
    finally { if (!silent) setLoading(false); }
  }, [token]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    pollRef.current = setInterval(() => load(true), 30_000);
    return () => clearInterval(pollRef.current);
  }, [load]);

  // Close on outside click
  useEffect(() => {
    const h = (e) => { if (dropdownRef.current && !dropdownRef.current.contains(e.target)) setOpen(false); };
    if (open) document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, [open]);

  const handleOpen = (notif) => { setOpen(false); setSelected(notif); };

  // Newest first
  const sorted = [...notifications].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

  return (
    <>
      <div className="relative" ref={dropdownRef}>
        {/* Bell button */}
        <button
          onClick={() => { setOpen((v) => !v); if (!open) load(); }}
          className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-400 dark:text-zinc-400 transition-colors relative"
          aria-label="Notifications"
        >
          <Bell size={16} />
          {notifications.length > 0 && (
            <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-blue-500 text-white text-[10px] font-bold flex items-center justify-center leading-none shadow">
              {notifications.length > 99 ? "99+" : notifications.length}
            </span>
          )}
        </button>

        {/* Dropdown */}
        {open && (
          <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-2xl shadow-2xl z-50 overflow-hidden flex flex-col max-h-[520px]">
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-zinc-800 shrink-0">
              <div className="flex items-center gap-2">
                <Bell size={15} className="text-blue-500" />
                <span className="font-bold text-sm text-slate-800 dark:text-zinc-100">Notifications</span>
                {notifications.length > 0 && (
                  <span className="bg-blue-500 text-white text-[10px] font-bold px-1.5 py-0.5 rounded-full leading-none">{notifications.length}</span>
                )}
              </div>
            </div>

            {/* List */}
            <div className="overflow-y-auto flex-1">
              {loading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-400">
                  <Loader2 size={22} className="animate-spin text-blue-400" />
                  <p className="text-xs">Loading…</p>
                </div>
              ) : sorted.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 text-slate-400 dark:text-zinc-500">
                  <div className="p-4 rounded-2xl bg-slate-100 dark:bg-zinc-800"><BellOff size={24} /></div>
                  <p className="text-sm font-semibold text-slate-600 dark:text-zinc-300">No notifications available.</p>
                </div>
              ) : (
                sorted.map((n) => <NotifRow key={n._id} notif={n} onOpen={handleOpen} />)
              )}
            </div>

            {/* Footer */}
            <div className="shrink-0 border-t border-slate-100 dark:border-zinc-800 px-4 py-2.5">
              <Link
                href={viewAllHref}
                onClick={() => setOpen(false)}
                className="flex items-center justify-center gap-1.5 text-xs font-semibold text-blue-500 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 transition-colors"
              >
                <ExternalLink size={11} /> View All Notifications
              </Link>
            </div>
          </div>
        )}
      </div>

      {/* Detail modal */}
      {selected && <NotifDetail notif={selected} onClose={() => setSelected(null)} />}
    </>
  );
}
