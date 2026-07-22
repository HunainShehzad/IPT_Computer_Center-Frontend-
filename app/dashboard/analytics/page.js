"use client";

import { useEffect, useState, useCallback } from "react";
import { useSession } from "next-auth/react";
import {
  TrendingUp, TrendingDown, IndianRupee, Calendar, Clock,
  CheckCircle, XCircle, BarChart2, RefreshCw, Users,
  AlertCircle, ArrowUpRight, ArrowDownRight, Minus,
  GraduationCap, Target, Percent, X
} from "lucide-react";
import { fetchAnalytics } from "@/lib/api";

// ─── Helpers ────────────────────────────────────────────────────────────────

const fmt = (n) =>
  typeof n === "number"
    ? "Rs." + n.toLocaleString("en-IN")
    : "Rs.—";

const pct = (n) =>
  typeof n === "number" ? `${n}%` : "—%";

function GrowthBadge({ value }) {
  if (value == null) return null;
  if (value > 0)
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
        <ArrowUpRight size={12} /> +{value}%
      </span>
    );
  if (value < 0)
    return (
      <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-red-500 dark:text-red-400">
        <ArrowDownRight size={12} /> {value}%
      </span>
    );
  return (
    <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-slate-400">
      <Minus size={12} /> 0%
    </span>
  );
}

// ─── Skeleton loader ────────────────────────────────────────────────────────

function Skeleton({ className = "" }) {
  return (
    <span
      className={`inline-block rounded-lg bg-slate-200 dark:bg-zinc-700 animate-pulse ${className}`}
    />
  );
}

// ─── KPI Card ────────────────────────────────────────────────────────────────

function KpiCard({ label, value, sub, icon: Icon, iconBg, iconColor, badge, loading }) {
  return (
    <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm flex flex-col gap-3">
      <div className="flex items-start justify-between">
        <div className={`p-2.5 rounded-xl ${iconBg}`}>
          <Icon size={18} className={iconColor} />
        </div>
        {badge}
      </div>
      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
          {label}
        </p>
        {loading ? (
          <Skeleton className="h-8 w-28" />
        ) : (
          <p className="text-2xl font-bold text-slate-800 dark:text-zinc-100 tabular-nums">{value}</p>
        )}
        {sub && (
          <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
            {loading ? <Skeleton className="h-3 w-20" /> : sub}
          </p>
        )}
      </div>
    </div>
  );
}

// ─── Pure CSS Bar Chart ──────────────────────────────────────────────────────
// Renders a grouped bar chart (expected / collected / pending) for 12 months.
// No external chart library — uses Tailwind utility classes only.

function MonthlyBarChart({ data, loading }) {
  if (loading) {
    return (
      <div className="flex items-end gap-1 h-40 px-2">
        {Array.from({ length: 12 }).map((_, i) => (
          <div key={i} className="flex-1 flex flex-col justify-end gap-0.5">
            <Skeleton className={`w-full`} style={{ height: `${30 + Math.random() * 60}%` }} />
          </div>
        ))}
      </div>
    );
  }

  const maxVal = Math.max(...data.map((d) => d.expected), 1);

  return (
    <div className="w-full overflow-x-auto">
      <div className="min-w-[520px]">
        {/* Bars */}
        <div className="flex items-end gap-1 h-44 px-1">
          {data.map((d) => {
            const expH  = Math.round((d.expected  / maxVal) * 100);
            const colH  = Math.round((d.collected / maxVal) * 100);
            const penH  = Math.round((d.pending   / maxVal) * 100);
            return (
              <div key={d.month} className="flex-1 flex items-end gap-px group relative">
                {/* Expected */}
                <div
                  title={`Expected: ${fmt(d.expected)}`}
                  className="flex-1 rounded-t bg-slate-200 dark:bg-zinc-700 transition-all duration-300 min-h-[2px]"
                  style={{ height: `${expH}%` }}
                />
                {/* Collected */}
                <div
                  title={`Collected: ${fmt(d.collected)}`}
                  className="flex-1 rounded-t bg-emerald-500 dark:bg-emerald-400 transition-all duration-300 min-h-[2px]"
                  style={{ height: `${colH}%` }}
                />
                {/* Pending */}
                <div
                  title={`Pending: ${fmt(d.pending)}`}
                  className="flex-1 rounded-t bg-amber-400 dark:bg-amber-500 transition-all duration-300 min-h-[2px]"
                  style={{ height: `${penH}%` }}
                />
              </div>
            );
          })}
        </div>
        {/* X-axis labels */}
        <div className="flex gap-1 px-1 mt-1">
          {data.map((d) => (
            <div key={d.month} className="flex-1 text-center text-[9px] font-semibold text-slate-400 dark:text-zinc-500 truncate">
              {d.shortLabel}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── Collection Rate Progress Bar ───────────────────────────────────────────

function RateBar({ rate, size = "md" }) {
  const color =
    rate >= 80 ? "bg-emerald-500" :
    rate >= 50 ? "bg-amber-400"   :
                 "bg-red-500";
  const h = size === "sm" ? "h-1.5" : "h-2";
  return (
    <div className={`w-full ${h} rounded-full bg-slate-100 dark:bg-zinc-800 overflow-hidden`}>
      <div
        className={`${h} rounded-full ${color} transition-all duration-500`}
        style={{ width: `${Math.min(rate, 100)}%` }}
      />
    </div>
  );
}

// ─── Monthly Breakdown Table ─────────────────────────────────────────────────

function MonthlyTable({ data, currentMonth, loading, onUnpaidClick }) {
  if (loading) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: 6 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left border-collapse">
        <thead>
          <tr className="bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase tracking-wider text-slate-400">
            <th className="px-4 py-3">Month</th>
            <th className="px-4 py-3 text-right">Expected</th>
            <th className="px-4 py-3 text-right">Collected</th>
            <th className="px-4 py-3 text-right">Pending</th>
            <th className="px-4 py-3 text-center">Paid</th>
            <th className="px-4 py-3 text-center">Unpaid</th>
            <th className="px-4 py-3 min-w-[100px]">Rate</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
          {data.map((row) => {
            const isCurrent = row.month === currentMonth;
            const hasUnpaid = row.unpaidCount > 0;
            return (
              <tr
                key={row.month}
                className={`transition-colors ${
                  isCurrent
                    ? "bg-blue-50/60 dark:bg-blue-500/5"
                    : "hover:bg-slate-50 dark:hover:bg-zinc-800/40"
                }`}
              >
                <td className="px-4 py-3 font-semibold text-slate-700 dark:text-zinc-200">
                  {row.fullLabel}
                  {isCurrent && (
                    <span className="ml-2 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-500/20 text-blue-600 dark:text-blue-400">
                      Current
                    </span>
                  )}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-zinc-300">
                  {fmt(row.expected)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                  {fmt(row.collected)}
                </td>
                <td className="px-4 py-3 text-right tabular-nums text-amber-600 dark:text-amber-400">
                  {fmt(row.pending)}
                </td>
                <td className="px-4 py-3 text-center">
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400">
                    <CheckCircle size={12} /> {row.paidCount}
                  </span>
                </td>
                <td className="px-4 py-3 text-center">
                  {hasUnpaid ? (
                    <button
                      onClick={() => onUnpaidClick(row)}
                      title={`View ${row.unpaidCount} pending student${row.unpaidCount !== 1 ? "s" : ""}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 hover:underline transition-colors cursor-pointer"
                    >
                      <XCircle size={12} />
                      {row.unpaidCount}
                      <span className="text-[9px] font-normal opacity-60 ml-0.5">view</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-300 dark:text-zinc-600">
                      <XCircle size={12} /> 0
                    </span>
                  )}
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2">
                    <RateBar rate={row.collectionRate} size="sm" />
                    <span className="text-xs font-bold text-slate-500 dark:text-zinc-400 w-8 text-right shrink-0">
                      {row.collectionRate}%
                    </span>
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ─── Batch Breakdown Table ───────────────────────────────────────────────────

function BatchTable({ data, loading }) {
  if (loading) {
    return (
      <div className="space-y-2 p-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    );
  }

  if (!data?.length) {
    return (
      <div className="p-10 text-center text-sm text-slate-400 dark:text-zinc-500">
        No batch data available.
      </div>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm text-left border-collapse">
        <thead>
          <tr className="bg-slate-50 dark:bg-zinc-800/60 border-b border-slate-200 dark:border-zinc-800 text-xs font-bold uppercase tracking-wider text-slate-400">
            <th className="px-4 py-3">Batch</th>
            <th className="px-4 py-3 text-center">Students</th>
            <th className="px-4 py-3 text-right">Expected</th>
            <th className="px-4 py-3 text-right">Collected</th>
            <th className="px-4 py-3 text-right">Pending</th>
            <th className="px-4 py-3 min-w-[110px]">Collection Rate</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
          {data.map((b) => (
            <tr
              key={b.batchId}
              className="hover:bg-slate-50 dark:hover:bg-zinc-800/40 transition-colors"
            >
              <td className="px-4 py-3">
                <div className="font-semibold text-slate-700 dark:text-zinc-200">{b.batchName}</div>
                <div className={`text-[10px] font-bold mt-0.5 ${
                  b.batchStatus === "active"
                    ? "text-emerald-500"
                    : "text-slate-400 dark:text-zinc-500"
                }`}>
                  ● {b.batchStatus?.toUpperCase()}
                </div>
              </td>
              <td className="px-4 py-3 text-center text-slate-500 dark:text-zinc-400 font-medium">
                {b.studentCount}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-slate-600 dark:text-zinc-300">
                {fmt(b.expected)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                {fmt(b.collected)}
              </td>
              <td className="px-4 py-3 text-right tabular-nums text-amber-600 dark:text-amber-400">
                {fmt(b.pending)}
              </td>
              <td className="px-4 py-3">
                <div className="flex items-center gap-2">
                  <RateBar rate={b.collectionRate} />
                  <span className="text-xs font-bold text-slate-500 dark:text-zinc-400 w-8 text-right shrink-0">
                    {b.collectionRate}%
                  </span>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ─── Section Header ──────────────────────────────────────────────────────────

function SectionHeader({ icon: Icon, title, sub }) {
  return (
    <div className="flex items-center gap-3 px-5 py-4 border-b border-slate-200 dark:border-zinc-800">
      <div className="p-2 rounded-xl bg-slate-100 dark:bg-zinc-800">
        <Icon size={15} className="text-slate-500 dark:text-zinc-400" />
      </div>
      <div>
        <h2 className="text-sm font-bold text-slate-700 dark:text-zinc-200">{title}</h2>
        {sub && <p className="text-xs text-slate-400 dark:text-zinc-500">{sub}</p>}
      </div>
    </div>
  );
}

// ─── Chart Legend ────────────────────────────────────────────────────────────

function ChartLegend() {
  return (
    <div className="flex items-center gap-4 text-xs font-semibold text-slate-500 dark:text-zinc-400">
      <span className="flex items-center gap-1.5">
        <span className="w-3 h-3 rounded bg-slate-200 dark:bg-zinc-700" /> Expected
      </span>
      <span className="flex items-center gap-1.5">
        <span className="w-3 h-3 rounded bg-emerald-500 dark:bg-emerald-400" /> Collected
      </span>
      <span className="flex items-center gap-1.5">
        <span className="w-3 h-3 rounded bg-amber-400 dark:bg-amber-500" /> Pending
      </span>
    </div>
  );
}

// ─── Pending Students Popup ──────────────────────────────────────────────────
// Opens when the admin clicks the unpaid count badge in the monthly table.
// Shows exactly which students have not paid for that month.

function PendingStudentsModal({ month, students, onClose }) {
  // Close on Escape key
  useEffect(() => {
    const h = (e) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
  }, [onClose]);

  // Lock body scroll
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = ""; };
  }, []);

  const total = students.reduce((s, st) => s + st.feeAmount, 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white dark:bg-zinc-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-zinc-700 flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 dark:border-zinc-800 shrink-0">
          <div>
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-lg bg-red-100 dark:bg-red-500/15">
                <XCircle size={14} className="text-red-500 dark:text-red-400" />
              </div>
              <h2 className="font-bold text-sm text-slate-800 dark:text-zinc-100">
                Pending Students — {month}
              </h2>
            </div>
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1 ml-8">
              {students.length} student{students.length !== 1 ? "s" : ""} · Total due: {fmt(total)}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-zinc-800 transition-colors"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Student list */}
        <div className="overflow-y-auto flex-1">
          {students.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 gap-2 text-slate-400 dark:text-zinc-500">
              <CheckCircle size={28} className="text-emerald-400" />
              <p className="text-sm font-semibold">All students paid!</p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-zinc-800">
              {students.map((s, idx) => (
                <li
                  key={s.studentId}
                  className="flex items-center gap-3 px-5 py-3 hover:bg-slate-50 dark:hover:bg-zinc-800/40 transition-colors"
                >
                  {/* Index circle */}
                  <span className="w-6 h-6 rounded-full bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400 text-[10px] font-bold flex items-center justify-center shrink-0">
                    {idx + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800 dark:text-zinc-100 truncate">
                      {s.name}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 truncate">
                      {s.batchName}
                    </p>
                  </div>
                  <span className="text-sm font-bold text-amber-600 dark:text-amber-400 tabular-nums shrink-0">
                    {fmt(s.feeAmount)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer totals */}
        {students.length > 0 && (
          <div className="shrink-0 px-5 py-3 border-t border-slate-100 dark:border-zinc-800 bg-slate-50 dark:bg-zinc-800/60 flex items-center justify-between text-xs font-bold text-slate-600 dark:text-zinc-300">
            <span>{students.length} student{students.length !== 1 ? "s" : ""} unpaid</span>
            <span className="text-amber-600 dark:text-amber-400">Total: {fmt(total)}</span>
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────

export default function FinancialAnalytics() {
  const { data: session } = useSession();
  const token = session?.accessToken;

  const [data, setData]       = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError]     = useState(null);
  const [lastFetched, setLastFetched] = useState(null);
  // { monthLabel, students[] } — set when user clicks an unpaid count badge
  const [pendingPopup, setPendingPopup] = useState(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setError(null);
    try {
      const result = await fetchAnalytics(token);
      setData(result);
      setLastFetched(new Date());
    } catch (err) {
      setError(err.message || "Failed to load analytics.");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { load(); }, [load]);

  const now        = new Date();
  const curMonth   = now.getMonth() + 1;
  const curYear    = data?.year ?? now.getFullYear();
  const prevYear   = data?.prevYear ?? (curYear - 1);

  // ── KPI card definitions ────────────────────────────────────────────────
  const kpiCards = [
    {
      label:    "Total Revenue (All-Time)",
      value:    fmt(data?.totalRevenue),
      sub:      `${fmt(data?.totalExpected)} expected overall`,
      icon:     IndianRupee,
      iconBg:   "bg-emerald-100 dark:bg-emerald-500/15",
      iconColor:"text-emerald-600 dark:text-emerald-400",
      badge:    null,
    },
    {
      label:    `Revenue ${curYear}`,
      value:    fmt(data?.yearlyRevenue),
      sub:      `vs ${fmt(data?.prevYearRevenue)} in ${prevYear}`,
      icon:     TrendingUp,
      iconBg:   "bg-blue-100 dark:bg-blue-500/15",
      iconColor:"text-blue-600 dark:text-blue-400",
      badge:    <GrowthBadge value={data?.yoyGrowth} />,
    },
    {
      label:    "Total Pending (All-Time)",
      value:    fmt(data?.totalPending),
      sub:      `${fmt(data?.yearlyPending)} pending this year`,
      icon:     AlertCircle,
      iconBg:   "bg-amber-100 dark:bg-amber-500/15",
      iconColor:"text-amber-600 dark:text-amber-400",
      badge:    null,
    },
    {
      label:    `Collection Rate ${curYear}`,
      value:    pct(data?.collectionRate),
      sub:      `${fmt(data?.yearlyCollected ?? data?.yearlyRevenue)} of ${fmt(data?.yearlyExpected)} collected`,
      icon:     Percent,
      iconBg:   "bg-violet-100 dark:bg-violet-500/15",
      iconColor:"text-violet-600 dark:text-violet-400",
      badge:    null,
    },
  ];

  const timeCards = [
    {
      label:    "Today's Income",
      value:    fmt(data?.todayCollected),
      icon:     Clock,
      iconBg:   "bg-teal-100 dark:bg-teal-500/15",
      iconColor:"text-teal-600 dark:text-teal-400",
    },
    {
      label:    "This Week",
      value:    fmt(data?.thisWeekCollected),
      icon:     Calendar,
      iconBg:   "bg-indigo-100 dark:bg-indigo-500/15",
      iconColor:"text-indigo-600 dark:text-indigo-400",
    },
    {
      label:    "This Month",
      value:    fmt(data?.thisMonthCollected),
      sub:      `${data?.totalPaidThisMonth ?? "—"} paid · ${data?.totalUnpaidThisMonth ?? "—"} unpaid`,
      icon:     BarChart2,
      iconBg:   "bg-sky-100 dark:bg-sky-500/15",
      iconColor:"text-sky-600 dark:text-sky-400",
    },
    {
      label:    "This Year",
      value:    fmt(data?.yearlyRevenue),
      sub:      `YoY growth: ${pct(data?.yoyGrowth)}`,
      icon:     Target,
      iconBg:   "bg-rose-100 dark:bg-rose-500/15",
      iconColor:"text-rose-600 dark:text-rose-400",
      badge:    <GrowthBadge value={data?.yoyGrowth} />,
    },
  ];

  return (
    <div className="p-4 sm:p-6 max-w-7xl mx-auto space-y-6 text-slate-900 dark:text-zinc-50">

      {/* ── Pending students popup ── */}
      {pendingPopup && (
        <PendingStudentsModal
          month={pendingPopup.monthLabel}
          students={pendingPopup.students}
          onClose={() => setPendingPopup(null)}
        />
      )}

      {/* ── Page header ── */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-slate-200 dark:border-zinc-800 pb-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2">
            <BarChart2 size={22} className="text-blue-500" />
            Financial Analytics
          </h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">
            Real-time revenue, collection rates, and batch-wise performance for {curYear}.
          </p>
        </div>
        <div className="flex items-center gap-3">
          {lastFetched && (
            <p className="text-xs text-slate-400 dark:text-zinc-500 hidden sm:block">
              Updated {lastFetched.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })}
            </p>
          )}
          <button
            onClick={load}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold transition-all shadow-sm"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* ── Error state ── */}
      {error && (
        <div className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-2xl text-red-600 dark:text-red-400 text-sm font-medium">
          <AlertCircle size={16} className="shrink-0" />
          {error}
          <button onClick={load} className="ml-auto underline text-xs">Retry</button>
        </div>
      )}

      {/* ── Student / batch summary strip ── */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          {
            label: "Total Students",
            value: loading ? null : (data?.totalStudents ?? "—"),
            sub:   loading ? null : `${data?.activeStudents ?? "—"} active`,
            icon:  Users,
            color: "blue",
          },
          {
            label: "Active Students",
            value: loading ? null : (data?.activeStudents ?? "—"),
            sub:   loading ? null : `${(data?.totalStudents ?? 0) - (data?.activeStudents ?? 0)} have left`,
            icon:  Users,
            color: "emerald",
          },
          {
            label: "Paid This Month",
            value: loading ? null : (data?.totalPaidThisMonth ?? "—"),
            sub:   "successful collections",
            icon:  CheckCircle,
            color: "green",
          },
          {
            label: "Unpaid This Month",
            value: loading ? null : (data?.totalUnpaidThisMonth ?? "—"),
            sub:   "pending collections",
            icon:  XCircle,
            color: "red",
          },
        ].map(({ label, value, sub, icon: Icon, color }) => {
          const colorMap = {
            blue:    { bg: "bg-blue-100 dark:bg-blue-500/15",    text: "text-blue-600 dark:text-blue-400",    val: "text-blue-700 dark:text-blue-400"    },
            emerald: { bg: "bg-emerald-100 dark:bg-emerald-500/15", text: "text-emerald-600 dark:text-emerald-400", val: "text-emerald-700 dark:text-emerald-400" },
            green:   { bg: "bg-green-100 dark:bg-green-500/15",  text: "text-green-600 dark:text-green-400",  val: "text-green-700 dark:text-green-400"  },
            red:     { bg: "bg-red-100 dark:bg-red-500/15",      text: "text-red-500 dark:text-red-400",      val: "text-red-600 dark:text-red-400"      },
          };
          const c = colorMap[color];
          return (
            <div key={label} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm flex items-center gap-3">
              <div className={`p-2 rounded-xl ${c.bg}`}>
                <Icon size={16} className={c.text} />
              </div>
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">{label}</p>
                {loading
                  ? <Skeleton className="h-7 w-12 mt-1" />
                  : <p className={`text-2xl font-bold tabular-nums ${c.val}`}>{value}</p>
                }
                <p className="text-[10px] text-slate-400 dark:text-zinc-500 mt-0.5">{loading ? "" : sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* ── Revenue KPI cards ── */}
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500 mb-3">Revenue Overview</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {kpiCards.map((card) => (
            <KpiCard key={card.label} {...card} loading={loading} />
          ))}
        </div>
      </div>

      {/* ── Time-window cards ── */}
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500 mb-3">Income Windows</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {timeCards.map((card) => (
            <KpiCard key={card.label} {...card} loading={loading} />
          ))}
        </div>
      </div>

      {/* ── Collection Rate spotlight ── */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">
              Overall Collection Rate — {curYear}
            </p>
            {loading ? (
              <Skeleton className="h-10 w-24" />
            ) : (
              <p className="text-4xl font-bold tabular-nums text-slate-800 dark:text-zinc-100">
                {pct(data?.collectionRate)}
              </p>
            )}
            <p className="text-xs text-slate-400 dark:text-zinc-500 mt-1">
              {loading ? "" : `${fmt(data?.yearlyRevenue)} collected · ${fmt(data?.yearlyPending)} still pending`}
            </p>
          </div>
          <div className="w-full sm:w-64">
            <RateBar rate={loading ? 0 : (data?.collectionRate ?? 0)} />
            <div className="flex justify-between mt-1 text-[10px] font-semibold text-slate-400 dark:text-zinc-500">
              <span>0%</span>
              <span>100%</span>
            </div>
          </div>
        </div>
      </div>

      {/* ── Monthly bar chart ── */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
        <SectionHeader
          icon={BarChart2}
          title={`Monthly Revenue — ${curYear}`}
          sub="Expected vs Collected vs Pending for each month"
        />
        <div className="p-5">
          <div className="flex items-center justify-end mb-4">
            <ChartLegend />
          </div>
          <MonthlyBarChart
            data={data?.monthlyBreakdown ?? []}
            loading={loading}
          />
        </div>
      </div>

      {/* ── Monthly breakdown table ── */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
        <SectionHeader
          icon={Calendar}
          title={`Month-wise Breakdown — ${curYear}`}
          sub="Exact income, pending, and student counts per month"
        />
        <MonthlyTable
          data={data?.monthlyBreakdown ?? []}
          currentMonth={curMonth}
          loading={loading}
          onUnpaidClick={(row) => setPendingPopup({
            monthLabel: row.fullLabel,
            students:   row.pendingStudents ?? [],
          })}
        />
        {/* Yearly totals footer */}
        {!loading && data && (
          <div className="border-t-2 border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/60 px-4 py-3 flex flex-wrap gap-6 text-xs font-bold text-slate-600 dark:text-zinc-300">
            <span className="uppercase tracking-wide">Year Total</span>
            <span>Expected: <span className="text-slate-800 dark:text-zinc-100">{fmt(data.yearlyExpected)}</span></span>
            <span className="text-emerald-600 dark:text-emerald-400">Collected: {fmt(data.yearlyRevenue)}</span>
            <span className="text-amber-600 dark:text-amber-400">Pending: {fmt(data.yearlyPending)}</span>
            <span>Rate: {pct(data.collectionRate)}</span>
          </div>
        )}
      </div>

      {/* ── Batch breakdown table ── */}
      <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
        <SectionHeader
          icon={GraduationCap}
          title="Batch-wise Income"
          sub="All-time income and pending fees per batch, sorted by revenue"
        />
        <BatchTable data={data?.batchBreakdown} loading={loading} />
        {/* Grand totals footer */}
        {!loading && data && (
          <div className="border-t-2 border-slate-200 dark:border-zinc-700 bg-slate-50 dark:bg-zinc-800/60 px-4 py-3 flex flex-wrap gap-6 text-xs font-bold text-slate-600 dark:text-zinc-300">
            <span className="uppercase tracking-wide">All Batches</span>
            <span>Expected: <span className="text-slate-800 dark:text-zinc-100">{fmt(data.totalExpected)}</span></span>
            <span className="text-emerald-600 dark:text-emerald-400">Collected: {fmt(data.totalRevenue)}</span>
            <span className="text-amber-600 dark:text-amber-400">Pending: {fmt(data.totalPending)}</span>
          </div>
        )}
      </div>

      <p className="text-xs text-center text-slate-300 dark:text-zinc-700 pb-2">
        All figures are derived from actual fee records · IPT Computer Center
      </p>
    </div>
  );
}
