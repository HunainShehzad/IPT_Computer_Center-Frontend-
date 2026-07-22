"use client";
/**
 * LoginActivityView
 * Columns: Device · OS · Browser · IP Address · Login Time · Last Active · Status · Action
 */

import { useState, useEffect, useCallback } from "react";
import {
  Monitor, Smartphone, Tablet, Clock,
  LogOut, RefreshCw, Search, ChevronLeft, ChevronRight,
  Wifi, Trash2, AlertTriangle, CheckCircle2,
  XCircle, Activity, ShieldOff, ShieldCheck
} from "lucide-react";
import { fetchSessions, forceLogoutSession, cleanupSessions } from "@/lib/api";

// ── Small helpers ──────────────────────────────────────────────────────────

function DeviceIcon({ deviceType = "" }) {
  const t = deviceType.toLowerCase();
  if (t === "mobile") return <Smartphone size={18} className="text-blue-400"   />;
  if (t === "tablet") return <Tablet     size={18} className="text-purple-400" />;
  return                     <Monitor    size={18} className="text-slate-400"  />;
}

function BrowserIcon({ browser = "" }) {
  const b        = browser.toLowerCase();
  const initials = browser.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const colors   = {
    "google chrome":    "bg-yellow-500/15 text-yellow-400 border-yellow-500/25",
    "microsoft edge":   "bg-blue-500/15   text-blue-400   border-blue-500/25",
    "mozilla firefox":  "bg-orange-500/15 text-orange-400 border-orange-500/25",
    "safari":           "bg-sky-500/15    text-sky-400    border-sky-500/25",
    "opera":            "bg-red-500/15    text-red-400    border-red-500/25",
    "brave":            "bg-orange-500/15 text-orange-400 border-orange-500/25",
    "samsung internet": "bg-blue-500/15   text-blue-400   border-blue-500/25",
    "internet explorer":"bg-cyan-500/15   text-cyan-400   border-cyan-500/25",
  };
  const cls = colors[b] ?? "bg-slate-500/15 text-slate-400 border-slate-500/25";
  return (
    <span className={`inline-flex items-center justify-center w-6 h-6 rounded-md border text-[9px] font-bold shrink-0 ${cls}`}>
      {initials || "?"}
    </span>
  );
}

function StatusChip({ status }) {
  if (status === "active") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/25 whitespace-nowrap">
        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
        Active
      </span>
    );
  }
  if (status === "expired") {
    return (
      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-400 border border-amber-500/25 whitespace-nowrap">
        <XCircle size={11} />
        Expired
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-slate-500/15 text-slate-400 border border-slate-500/25 whitespace-nowrap">
      <LogOut size={11} />
      Logged Out
    </span>
  );
}

function fmt(dateStr) {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleString(undefined, {
    year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function timeAgo(dateStr) {
  if (!dateStr) return "—";
  const diff = Date.now() - new Date(dateStr).getTime();
  const s    = Math.floor(diff / 1000);
  if (s <  60) return "Just now";
  const m = Math.floor(s / 60);
  if (m <  60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h <  24) return `${h}h ago`;
  return `${Math.floor(h / 24)}d ago`;
}

const PAGE_SIZE = 10;

// ── Logout Device confirmation modal ──────────────────────────────────────

function LogoutDeviceModal({ session, onConfirm, onCancel, busy }) {
  if (!session) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.65)", backdropFilter: "blur(4px)" }}
    >
      <div className="w-full max-w-sm rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl overflow-hidden">
        {/* Accent bar */}
        <div className="h-1 w-full bg-gradient-to-r from-red-600 via-rose-500 to-red-600" />

        <div className="px-6 py-6 space-y-4">
          {/* Icon + title */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center shrink-0">
              <LogOut size={18} className="text-red-400" />
            </div>
            <h2 className="text-base font-bold text-white">Logout Device</h2>
          </div>

          {/* Message */}
          <p className="text-sm text-slate-400 leading-relaxed">
            Are you sure you want to log out this device?
          </p>
          <p className="text-sm text-slate-300 leading-relaxed">
            This device will immediately lose access to your account and will need to log in again.
          </p>

          {/* Device summary */}
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-800 border border-slate-700">
            <DeviceIcon deviceType={session.deviceType} />
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {session.deviceType || "Desktop"} &mdash; {session.browser || "Unknown Browser"}
              </p>
              <p className="text-[11px] text-slate-400 truncate">{session.os || "Unknown OS"}</p>
            </div>
          </div>

          {/* Buttons */}
          <div className="flex gap-3 pt-1">
            <button
              onClick={onCancel}
              disabled={busy}
              className="flex-1 py-2.5 rounded-xl border border-slate-700 text-sm font-semibold text-slate-300 hover:bg-slate-800 disabled:opacity-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={onConfirm}
              disabled={busy}
              className="flex-1 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors shadow-lg shadow-red-900/30"
            >
              {busy ? "Logging out…" : "Logout Device"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────

export default function LoginActivityView({ token, role }) {
  const [sessions,         setSessions]         = useState([]);
  const [loading,          setLoading]          = useState(true);
  const [error,            setError]            = useState(null);
  const [search,           setSearch]           = useState("");
  const [page,             setPage]             = useState(1);
  // Modal state: holds the full session object being confirmed, or null
  const [modalSession,     setModalSession]     = useState(null);
  const [logoutBusy,       setLogoutBusy]       = useState(false);
  const [logoutOtherBusy,  setLogoutOtherBusy]  = useState(false);
  const [confirmLogoutAll, setConfirmLogoutAll] = useState(false);
  const [cleanupBusy,      setCleanupBusy]      = useState(false);
  const [toast,            setToast]            = useState(null);

  // ── Fetch ──────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchSessions(token);
      setSessions(data.sessions ?? []);
    } catch (err) {
      setError(err.message || "Failed to load sessions.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  // ── Toast ──────────────────────────────────────────────────────────────

  function showToast(type, message) {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  }

  // ── Force logout single device (triggered from modal) ─────────────────

  async function handleConfirmLogout() {
    if (!modalSession) return;
    setLogoutBusy(true);
    try {
      await forceLogoutSession(modalSession._id, token);
      showToast("success", "Device logged out successfully.");
      setModalSession(null);
      await load();
    } catch (err) {
      showToast("error", err.message || "Failed to log out device.");
    } finally {
      setLogoutBusy(false);
    }
  }

  // ── Logout ALL other active devices ───────────────────────────────────

  const otherActiveSessions = sessions.filter((s) => s.status === "active" && !s.isCurrent);

  async function handleLogoutOtherDevices() {
    setLogoutOtherBusy(true);
    setConfirmLogoutAll(false);
    let failed = 0;
    for (const s of otherActiveSessions) {
      try { await forceLogoutSession(s._id, token); }
      catch { failed++; }
    }
    if (failed === 0) showToast("success", `${otherActiveSessions.length} other device(s) logged out.`);
    else              showToast("error", `${failed} device(s) could not be logged out.`);
    await load();
    setLogoutOtherBusy(false);
  }

  // ── Cleanup idle sessions (admin only) ────────────────────────────────

  async function handleCleanup() {
    setCleanupBusy(true);
    try {
      const res = await cleanupSessions(token);
      showToast("success", res.message || "Cleanup complete.");
      await load();
    } catch (err) {
      showToast("error", err.message || "Cleanup failed.");
    } finally {
      setCleanupBusy(false);
    }
  }

  // ── Filter + paginate ─────────────────────────────────────────────────

  const q = search.trim().toLowerCase();
  const filtered = sessions.filter((s) => {
    if (!q) return true;
    return (
      (s.deviceType ?? "").toLowerCase().includes(q) ||
      (s.browser    ?? "").toLowerCase().includes(q) ||
      (s.os         ?? "").toLowerCase().includes(q) ||
      (s.ipAddress  ?? "").toLowerCase().includes(q)
    );
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage   = Math.min(page, totalPages);
  const pageItems  = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  function handleSearch(v) { setSearch(v); setPage(1); }

  // ── Action cell helper ─────────────────────────────────────────────────
  // Returns the JSX for the Action column / mobile action area.
  function ActionCell({ s }) {
    if (s.isCurrent) {
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-400 border border-blue-400/30 whitespace-nowrap">
          <ShieldCheck size={11} />
          Current Device
        </span>
      );
    }
    if (s.status !== "active") return null;
    return (
      <button
        onClick={() => setModalSession(s)}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-red-400 border border-red-500/30 hover:bg-red-500/10 transition-colors whitespace-nowrap"
      >
        <LogOut size={12} />
        Logout Device
      </button>
    );
  }

  // ── Render ────────────────────────────────────────────────────────────

  return (
    <div className="p-4 md:p-6 max-w-6xl mx-auto space-y-5">

      {/* Confirmation modal */}
      <LogoutDeviceModal
        session={modalSession}
        onConfirm={handleConfirmLogout}
        onCancel={() => setModalSession(null)}
        busy={logoutBusy}
      />

      {/* Toast */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-3 px-4 py-3 rounded-xl shadow-xl border text-sm font-medium ${
            toast.type === "success"
              ? "bg-emerald-900/90 border-emerald-500/40 text-emerald-300"
              : "bg-red-900/90 border-red-500/40 text-red-300"
          }`}
        >
          {toast.type === "success" ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          {toast.message}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-500/15 border border-blue-500/25 flex items-center justify-center">
            <Activity size={20} className="text-blue-400" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-slate-800 dark:text-white">Login Activity</h1>
            <p className="text-xs text-slate-400">
              {sessions.length} device{sessions.length !== 1 ? "s" : ""} recorded
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Logout other devices */}
          {otherActiveSessions.length > 0 && (
            confirmLogoutAll ? (
              <div className="flex items-center gap-2 px-3 py-2 rounded-xl border border-red-500/30 bg-red-500/5">
                <span className="text-xs text-slate-400 whitespace-nowrap">
                  Log out {otherActiveSessions.length} other device{otherActiveSessions.length !== 1 ? "s" : ""}?
                </span>
                <button
                  onClick={handleLogoutOtherDevices}
                  disabled={logoutOtherBusy}
                  className="text-xs font-semibold text-red-400 hover:text-red-300 disabled:opacity-50 whitespace-nowrap"
                >
                  {logoutOtherBusy ? "Working…" : "Yes, Logout"}
                </button>
                <button
                  onClick={() => setConfirmLogoutAll(false)}
                  className="text-xs text-slate-400 hover:text-slate-300"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                onClick={() => setConfirmLogoutAll(true)}
                disabled={logoutOtherBusy}
                className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border border-red-500/30 text-red-400 hover:bg-red-500/10 disabled:opacity-50 transition-colors"
              >
                <ShieldOff size={13} />
                Logout Other Devices
              </button>
            )
          )}

          {/* Cleanup — admin only */}
          {role === "admin" && (
            <button
              onClick={handleCleanup}
              disabled={cleanupBusy}
              className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border border-amber-500/30 text-amber-400 hover:bg-amber-500/10 disabled:opacity-50 transition-colors"
            >
              <Trash2 size={13} />
              {cleanupBusy ? "Cleaning…" : "Expire Idle"}
            </button>
          )}

          {/* Refresh */}
          <button
            onClick={load}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
        <input
          type="text"
          value={search}
          onChange={(e) => handleSearch(e.target.value)}
          placeholder="Search by device, browser, OS or IP…"
          className="w-full pl-9 pr-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 text-sm text-slate-700 dark:text-slate-200 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/40 transition"
        />
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-3 px-4 py-3 rounded-xl bg-red-500/10 border border-red-500/25 text-red-400 text-sm">
          <AlertTriangle size={16} />
          {error}
        </div>
      )}

      {/* Desktop table */}
      {!loading && !error && (
        <>
          <div className="hidden lg:block rounded-2xl border border-slate-200 dark:border-slate-700/60 overflow-hidden shadow-sm">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700">
                  {["Device", "Operating System", "Browser", "IP Address", "Login Time", "Last Active", "Status", "Action"].map((h) => (
                    <th key={h} className="px-4 py-3 text-left text-xs font-semibold text-slate-500 dark:text-slate-400 uppercase tracking-wide whitespace-nowrap">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {pageItems.length === 0 && (
                  <tr>
                    <td colSpan={8} className="px-4 py-12 text-center text-slate-400 text-sm">
                      No sessions found.
                    </td>
                  </tr>
                )}
                {pageItems.map((s) => (
                  <tr
                    key={s._id}
                    className={`transition-colors ${
                      s.isCurrent
                        ? "bg-blue-50/60 dark:bg-blue-900/10"
                        : "bg-white dark:bg-slate-900/40 hover:bg-slate-50 dark:hover:bg-slate-800/40"
                    }`}
                  >
                    {/* Device */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <DeviceIcon deviceType={s.deviceType} />
                        <span className="font-medium text-slate-700 dark:text-slate-200 text-sm">
                          {s.deviceType || "Desktop"}
                        </span>
                      </div>
                    </td>
                    {/* OS */}
                    <td className="px-4 py-3 text-slate-600 dark:text-slate-300 text-xs whitespace-nowrap">
                      {s.os || "—"}
                    </td>
                    {/* Browser */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2 text-slate-600 dark:text-slate-300 text-xs">
                        <BrowserIcon browser={s.browser} />
                        <span>{s.browser || "Unknown"}</span>
                      </div>
                    </td>
                    {/* IP */}
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800 px-2 py-0.5 rounded-lg">
                        {s.ipAddress || "—"}
                      </span>
                    </td>
                    {/* Login time */}
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        <Clock size={11} className="shrink-0" />
                        {fmt(s.loginAt)}
                      </div>
                    </td>
                    {/* Last active */}
                    <td className="px-4 py-3 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {s.status === "active" ? timeAgo(s.lastActiveAt) : fmt(s.logoutAt)}
                    </td>
                    {/* Status */}
                    <td className="px-4 py-3">
                      <StatusChip status={s.status} />
                    </td>
                    {/* Action */}
                    <td className="px-4 py-3">
                      <ActionCell s={s} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile / tablet card list */}
          <div className="lg:hidden space-y-3">
            {pageItems.length === 0 && (
              <div className="text-center text-slate-400 text-sm py-10">No sessions found.</div>
            )}
            {pageItems.map((s) => (
              <div
                key={s._id}
                className={`rounded-2xl border p-4 space-y-3 ${
                  s.isCurrent
                    ? "border-blue-400/40 bg-blue-50/50 dark:bg-blue-900/10"
                    : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/40"
                }`}
              >
                {/* Top row: device + status */}
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <DeviceIcon deviceType={s.deviceType} />
                    <div className="font-semibold text-sm text-slate-700 dark:text-slate-200">
                      {s.deviceType || "Desktop"}
                    </div>
                  </div>
                  <StatusChip status={s.status} />
                </div>

                {/* Details */}
                <div className="space-y-1.5 text-xs text-slate-500 dark:text-slate-400">
                  <div className="flex items-center gap-1.5">
                    <BrowserIcon browser={s.browser} />
                    <span className="text-slate-600 dark:text-slate-300 font-medium">
                      {s.browser || "Unknown Browser"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Monitor size={11} className="shrink-0" />
                    {s.os || "Unknown OS"}
                  </div>
                  <div>
                    <span className="font-mono bg-slate-100 dark:bg-slate-800 px-1.5 py-0.5 rounded text-[10px]">
                      {s.ipAddress || "—"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Clock size={11} className="shrink-0" />
                    Logged in {fmt(s.loginAt)}
                  </div>
                  <div className="text-slate-400">
                    {s.status === "active"
                      ? `Last active ${timeAgo(s.lastActiveAt)}`
                      : `Ended ${fmt(s.logoutAt)}`}
                  </div>
                </div>

                {/* Action area */}
                <div className="pt-1">
                  {s.isCurrent ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-blue-500/15 text-blue-400 border border-blue-400/30">
                      <ShieldCheck size={11} />
                      Current Device
                    </span>
                  ) : s.status === "active" ? (
                    <button
                      onClick={() => setModalSession(s)}
                      className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs font-semibold text-red-400 border border-red-500/25 hover:bg-red-500/10 transition-colors"
                    >
                      <LogOut size={12} /> Logout Device
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
              <span>
                Showing {(safePage - 1) * PAGE_SIZE + 1}–{Math.min(safePage * PAGE_SIZE, filtered.length)} of {filtered.length}
              </span>
              <div className="flex items-center gap-1">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={safePage === 1}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft size={15} />
                </button>
                {Array.from({ length: totalPages }, (_, i) => i + 1)
                  .filter((n) => Math.abs(n - safePage) <= 2)
                  .map((n) => (
                    <button
                      key={n}
                      onClick={() => setPage(n)}
                      className={`w-8 h-8 rounded-lg text-xs font-semibold border transition-colors ${
                        n === safePage
                          ? "bg-blue-600 border-blue-600 text-white"
                          : "border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                <button
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={safePage === totalPages}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 transition-colors"
                >
                  <ChevronRight size={15} />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Loading skeleton */}
      {loading && (
        <div className="space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="h-14 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
          ))}
        </div>
      )}
    </div>
  );
}
