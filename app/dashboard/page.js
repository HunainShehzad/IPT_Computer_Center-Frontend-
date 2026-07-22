"use client";

import { useEffect, useState } from "react";
import { useSession } from "next-auth/react";
import {
  Users, GraduationCap, UserCheck, BookOpen,
  Calendar, CreditCard, ClipboardList, FileText,
  UserPlus, Printer, ArrowRight, TrendingUp, Activity, BarChart2
} from "lucide-react";
import Link from "next/link";
import { fetchStats } from "@/lib/api";

export default function DashboardOverview() {
  const { data: session } = useSession();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [greeting, setGreeting] = useState("");

  useEffect(() => {
    const getGreeting = () => {
      const hour = new Date().getHours(); // 0-23, user's local time
      if (hour >= 5  && hour < 12) return "Good Morning";
      if (hour >= 12 && hour < 17) return "Good Afternoon";
      if (hour >= 17 && hour < 21) return "Good Evening";
      return "Good Night";
    };
    setGreeting(getGreeting());
  }, []);

  useEffect(() => {
    fetchStats(session?.accessToken)
      .then((d) => { setStats(d); setLoading(false); })
      .catch(() => setLoading(false));
  }, [session]);

  const statCards = [
    {
      label: "Total Students",
      value: stats?.totalStudents ?? "—",
      sub: `${stats?.activeStudents ?? "—"} active`,
      icon: Users,
      iconBg: "bg-blue-100 dark:bg-blue-500/15",
      iconColor: "text-blue-600 dark:text-blue-400",
      valueColor: "text-blue-700 dark:text-blue-400",
      href: "/dashboard/students",
    },
    {
      label: "Active Students",
      value: stats?.activeStudents ?? "—",
      sub: `${(stats?.totalStudents ?? 0) - (stats?.activeStudents ?? 0)} have left`,
      icon: UserCheck,
      iconBg: "bg-emerald-100 dark:bg-emerald-500/15",
      iconColor: "text-emerald-600 dark:text-emerald-400",
      valueColor: "text-emerald-700 dark:text-emerald-400",
      href: "/dashboard/students",
    },
    {
      label: "Total Batches",
      value: stats?.totalBatches ?? "—",
      sub: `${stats?.activeBatches ?? "—"} running`,
      icon: GraduationCap,
      iconBg: "bg-violet-100 dark:bg-violet-500/15",
      iconColor: "text-violet-600 dark:text-violet-400",
      valueColor: "text-violet-700 dark:text-violet-400",
      href: "/dashboard/batches",
    },
    {
      label: "Active Batches",
      value: stats?.activeBatches ?? "—",
      sub: `${(stats?.totalBatches ?? 0) - (stats?.activeBatches ?? 0)} completed`,
      icon: BookOpen,
      iconBg: "bg-amber-100 dark:bg-amber-500/15",
      iconColor: "text-amber-600 dark:text-amber-400",
      valueColor: "text-amber-700 dark:text-amber-400",
      href: "/dashboard/batches",
    },
  ];

  const quickLinks = [
    { label: "New Admission",     href: "/dashboard/students",          icon: UserPlus,      bg: "bg-blue-500",    desc: "Add a new student" },
    { label: "Mark Attendance",   href: "/dashboard/attendance",        icon: Calendar,      bg: "bg-emerald-500", desc: "Today's class" },
    { label: "Attendance Report", href: "/dashboard/attendance-report", icon: ClipboardList, bg: "bg-indigo-500",  desc: "Monthly grid" },
    { label: "Fees Ledger",       href: "/dashboard/fees",              icon: CreditCard,    bg: "bg-amber-500",   desc: "Manage payments" },
    { label: "Fee Report",        href: "/dashboard/fee-report",        icon: FileText,      bg: "bg-teal-500",    desc: "Monthly summary" },
    { label: "Bulk Report",       href: "/dashboard/bulk-report",       icon: Printer,       bg: "bg-violet-500",  desc: "Print all students" },
    { label: "Analytics",         href: "/dashboard/analytics",         icon: BarChart2,     bg: "bg-rose-500",    desc: "Revenue & insights" },
  ];

  const Skeleton = () => (
    <span className="inline-block h-9 w-14 rounded-lg bg-slate-200 dark:bg-zinc-700 animate-pulse" />
  );

  return (
    <div className="p-4 sm:p-6 lg:p-8 max-w-6xl mx-auto space-y-8">

      {/* ── Hero banner ── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-indigo-700 dark:from-blue-900 dark:via-blue-900 dark:to-indigo-950 p-7 sm:p-10 shadow-xl">
        <div className="absolute -top-10 -right-10 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute bottom-0 right-10 w-64 h-32 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute top-6 right-40 w-20 h-20 rounded-full bg-white/5 pointer-events-none" />
        <div className="relative">
          <p className="text-blue-200/70 text-sm font-medium mb-1 flex items-center gap-1.5">
            <Activity size={13} /> IPT Computer Center — SMS Portal
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
             {greeting}, Admin 👋
          </h1>
          <p className="text-blue-200/60 mt-2 text-sm max-w-md">
            Manage students, attendance, and fees all in one place.
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/dashboard/students"
              className="inline-flex items-center gap-1.5 bg-white text-blue-700 font-semibold text-sm px-4 py-2 rounded-xl shadow hover:shadow-md transition-all hover:-translate-y-0.5">
              <UserPlus size={14} /> New Admission
            </Link>
            <Link href="/dashboard/attendance"
              className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white font-semibold text-sm px-4 py-2 rounded-xl transition-all hover:-translate-y-0.5">
              <Calendar size={14} /> Mark Attendance
            </Link>
          </div>
        </div>
      </div>

      {/* ── Stats ── */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500 mb-3 flex items-center gap-2">
          <TrendingUp size={12} /> Live Overview
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <Link key={card.label} href={card.href}>
                <div className="group relative bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm hover:shadow-lg hover:-translate-y-1 transition-all duration-200 h-full overflow-hidden">
                  {/* subtle gradient blob */}
                  <div className="absolute -bottom-4 -right-4 w-20 h-20 rounded-full bg-slate-50 dark:bg-zinc-800 opacity-60 pointer-events-none" />
                  <div className={`inline-flex p-2.5 rounded-xl ${card.iconBg} mb-4`}>
                    <Icon size={18} className={card.iconColor} />
                  </div>
                  <div className={`text-3xl font-bold tracking-tight ${card.valueColor}`}>
                    {loading ? <Skeleton /> : card.value}
                  </div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-zinc-400 mt-1.5">{card.label}</p>
                  <p className="text-xs text-slate-400 dark:text-zinc-600 mt-0.5">{loading ? "…" : card.sub}</p>
                  <div className={`mt-3 flex items-center gap-1 text-xs font-semibold ${card.iconColor} opacity-0 group-hover:opacity-100 transition-opacity`}>
                    View <ArrowRight size={11} />
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {/* ── Quick actions ── */}
      <div>
        <h2 className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500 mb-3">Quick Actions</h2>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-7 gap-3">
          {quickLinks.map((q) => {
            const Icon = q.icon;
            return (
              <Link key={q.href} href={q.href}>
                <div className="group bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-200 text-center h-full flex flex-col items-center justify-center gap-2">
                  <div className={`w-10 h-10 rounded-xl ${q.bg} flex items-center justify-center shadow-sm`}>
                    <Icon size={18} className="text-white" />
                  </div>
                  <p className="text-xs font-semibold text-slate-700 dark:text-zinc-200 leading-tight">{q.label}</p>
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 leading-tight">{q.desc}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-center text-slate-300 dark:text-zinc-700 pb-2">
        IPT Computer Center · School Management System
      </p>
    </div>
  );
}
