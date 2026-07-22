"use client";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Users, GraduationCap, Calendar, TrendingUp,
  ArrowRight, ClipboardList, DollarSign, User, Activity
} from "lucide-react";
import { fetchStudents } from "@/lib/api";

export default function TeacherDashboard() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const [stats, setStats]     = useState(null);
  const [greeting, setGreeting] = useState("Good Day");

  useEffect(() => {
    const h = new Date().getHours();
    if (h >= 5  && h < 12) setGreeting("Good Morning");
    else if (h >= 12 && h < 17) setGreeting("Good Afternoon");
    else if (h >= 17 && h < 21) setGreeting("Good Evening");
    else setGreeting("Good Night");
  }, []);

  useEffect(() => {
    if (!session?.user?.assignedBatches?.length || !token) return;
    Promise.all(
      session.user.assignedBatches.map((bId) =>
        fetchStudents(bId, { activeOnly: true }, token)
      )
    ).then((results) => {
      setStats({
        totalStudents:   results.flat().length,
        assignedBatches: session.user.assignedBatches.length,
      });
    }).catch(console.error);
  }, [session, token]);

  const today = new Date().toLocaleDateString("en-US", {
    weekday: "long", year: "numeric", month: "long", day: "numeric",
  });

  const statCards = [
    {
      label: "My Students",
      value: stats?.totalStudents ?? "—",
      icon: Users,
      from: "from-blue-500", to: "to-blue-600",
      shadow: "shadow-blue-500/30",
      sub: "Active students",
    },
    {
      label: "My Batches",
      value: stats?.assignedBatches ?? "—",
      icon: GraduationCap,
      from: "from-violet-500", to: "to-violet-600",
      shadow: "shadow-violet-500/30",
      sub: "Assigned batches",
    },
    {
      label: "Today",
      value: new Date().getDate(),
      icon: Calendar,
      from: "from-emerald-500", to: "to-teal-500",
      shadow: "shadow-emerald-500/30",
      sub: new Date().toLocaleString("en-US", { month: "short", year: "numeric" }),
    },
    {
      label: "Attendance",
      value: "—",
      icon: TrendingUp,
      from: "from-amber-500", to: "to-orange-500",
      shadow: "shadow-amber-500/30",
      sub: "This month",
    },
  ];

  const quickLinks = [
    { label: "Mark Attendance",  href: "/teacher/attendance",        icon: Calendar,      desc: "Mark today's class",   color: "emerald" },
    { label: "My Students",      href: "/teacher/students",          icon: Users,         desc: "View student list",    color: "blue"    },
    { label: "My Batches",       href: "/teacher/batches",           icon: GraduationCap, desc: "Batch details",        color: "violet"  },
    { label: "Attendance Report",href: "/teacher/attendance-report", icon: ClipboardList, desc: "Monthly report",       color: "teal"    },
    { label: "My Salary",        href: "/teacher/my-salary",         icon: DollarSign,    desc: "Salary status",        color: "green"   },
    { label: "My Profile",       href: "/teacher/profile",           icon: User,          desc: "Profile & password",   color: "rose"    },
  ];

  const qlColor = {
    emerald: { bg: "bg-emerald-50 dark:bg-emerald-500/10", border: "border-emerald-200 dark:border-emerald-500/20", icon: "bg-emerald-500", text: "text-emerald-700 dark:text-emerald-300" },
    blue:    { bg: "bg-blue-50 dark:bg-blue-500/10",    border: "border-blue-200 dark:border-blue-500/20",    icon: "bg-blue-500",    text: "text-blue-700 dark:text-blue-300"    },
    violet:  { bg: "bg-violet-50 dark:bg-violet-500/10",border: "border-violet-200 dark:border-violet-500/20",icon: "bg-violet-500",  text: "text-violet-700 dark:text-violet-300"  },
    teal:    { bg: "bg-teal-50 dark:bg-teal-500/10",    border: "border-teal-200 dark:border-teal-500/20",    icon: "bg-teal-500",    text: "text-teal-700 dark:text-teal-300"    },
    green:   { bg: "bg-green-50 dark:bg-green-500/10",  border: "border-green-200 dark:border-green-500/20",  icon: "bg-green-500",   text: "text-green-700 dark:text-green-300"  },
    rose:    { bg: "bg-rose-50 dark:bg-rose-500/10",    border: "border-rose-200 dark:border-rose-500/20",    icon: "bg-rose-500",    text: "text-rose-700 dark:text-rose-300"    },
  };

  return (
    <div className="p-4 sm:p-6 max-w-5xl mx-auto space-y-6">

      {/* ── Hero banner ── */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-700 p-7 sm:p-10 shadow-2xl shadow-violet-500/20">
        {/* Decorative blobs */}
        <div className="absolute -top-8 -right-8 w-48 h-48 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute bottom-0 right-16 w-56 h-28 rounded-full bg-white/5 pointer-events-none" />
        <div className="absolute top-8 right-48 w-16 h-16 rounded-full bg-white/8 pointer-events-none" />

        <div className="relative">
          <p className="text-violet-200/70 text-xs font-semibold uppercase tracking-widest mb-2 flex items-center gap-1.5">
            <Activity size={12} /> IPT Computer Center — Teacher Portal
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight">
            {greeting}, {session?.user?.name?.split(" ")[0]} 👋
          </h1>
          <p className="text-violet-200/60 mt-2 text-sm">{today}</p>

          {session?.user?.department && (
            <div className="mt-4 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/10 border border-white/15 text-white text-xs font-semibold">
              🏫 {session.user.department}
            </div>
          )}

          <div className="mt-5 flex flex-wrap gap-2">
            <Link href="/teacher/attendance"
              className="inline-flex items-center gap-1.5 bg-white text-violet-700 font-bold text-sm px-4 py-2 rounded-xl shadow hover:shadow-md transition-all hover:-translate-y-0.5">
              <Calendar size={14} /> Mark Attendance
            </Link>
            <Link href="/teacher/students"
              className="inline-flex items-center gap-1.5 bg-white/15 hover:bg-white/25 text-white font-semibold text-sm px-4 py-2 rounded-xl transition-all hover:-translate-y-0.5">
              <Users size={14} /> My Students
            </Link>
          </div>
        </div>
      </div>

      {/* ── Stat cards ── */}
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500 mb-3 flex items-center gap-2">
          <TrendingUp size={12} /> Overview
        </p>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {statCards.map((card) => {
            const Icon = card.icon;
            return (
              <div key={card.label} className="relative bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm overflow-hidden group hover:shadow-lg hover:-translate-y-1 transition-all duration-200">
                {/* Gradient accent top-right */}
                <div className={`absolute top-0 right-0 w-20 h-20 rounded-bl-3xl bg-gradient-to-br ${card.from} ${card.to} opacity-10 group-hover:opacity-20 transition-opacity`} />
                <div className={`inline-flex p-2.5 rounded-xl bg-gradient-to-br ${card.from} ${card.to} shadow-lg ${card.shadow} mb-4`}>
                  <Icon size={17} className="text-white" />
                </div>
                <div className="text-3xl font-bold text-slate-800 dark:text-zinc-100 tabular-nums">
                  {card.value}
                </div>
                <p className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mt-1">{card.label}</p>
                <p className="text-[10px] text-slate-300 dark:text-zinc-600 mt-0.5">{card.sub}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* ── Quick actions ── */}
      <div>
        <p className="text-xs font-bold uppercase tracking-widest text-slate-400 dark:text-zinc-500 mb-3">Quick Actions</p>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          {quickLinks.map((q) => {
            const Icon = q.icon;
            const c = qlColor[q.color];
            return (
              <Link key={q.href} href={q.href}>
                <div className={`group h-full border rounded-2xl p-4 shadow-sm hover:shadow-md hover:-translate-y-1 transition-all duration-200 text-center flex flex-col items-center justify-center gap-2.5 ${c.bg} ${c.border}`}>
                  <div className={`w-10 h-10 rounded-xl ${c.icon} flex items-center justify-center shadow-sm`}>
                    <Icon size={18} className="text-white" />
                  </div>
                  <p className={`text-xs font-bold leading-tight ${c.text}`}>{q.label}</p>
                  <p className="text-[10px] text-slate-400 dark:text-zinc-500 leading-tight">{q.desc}</p>
                  <ArrowRight size={10} className={`${c.text} opacity-0 group-hover:opacity-100 transition-opacity`} />
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <p className="text-xs text-center text-slate-300 dark:text-zinc-700 pb-2">
        IPT Computer Center · Teacher Portal
      </p>
    </div>
  );
}
