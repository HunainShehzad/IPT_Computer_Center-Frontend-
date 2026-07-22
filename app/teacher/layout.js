"use client";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useCallback } from "react";
import { signOut, useSession } from "next-auth/react";
import Swal from "sweetalert2";
import {
  Sun, Moon, Calendar, LayoutDashboard, Users,
  Menu, X, GraduationCap, LogOut, User, ClipboardList,
  Bell, DollarSign, ChevronRight, Activity
} from "lucide-react";
import NotificationBell from "@/app/components/NotificationBell";
import SessionExpiredModal from "@/app/components/SessionExpiredModal";
import { useSessionGuard } from "@/app/hooks/useSessionGuard";

const navLinks = [
  { name: "Dashboard",               href: "/teacher",                   icon: LayoutDashboard, color: "violet" },
  { name: "My Students",             href: "/teacher/students",          icon: Users,           color: "blue"   },
  { name: "Attendance",              href: "/teacher/attendance",        icon: Calendar,        color: "emerald"},
  { name: "Attendance Report",       href: "/teacher/attendance-report", icon: ClipboardList,   color: "teal"   },
  { name: "My Attendance",           href: "/teacher/my-attendance",     icon: Calendar,        color: "indigo" },
  { name: "My Salary",               href: "/teacher/my-salary",         icon: DollarSign,      color: "green"  },
  { name: "My Batches",              href: "/teacher/batches",           icon: GraduationCap,   color: "amber"  },
  { name: "Profile",                 href: "/teacher/profile",           icon: User,            color: "rose"   },
  { name: "Notifications",           href: "/teacher/notifications",     icon: Bell,            color: "orange" },
  { name: "Login Activity",          href: "/teacher/login-activity",    icon: Activity,        color: "cyan"   },
];

const activeColorMap = {
  violet:  "bg-violet-500/20 text-violet-300 border-l-2 border-violet-400",
  blue:    "bg-blue-500/20 text-blue-300 border-l-2 border-blue-400",
  emerald: "bg-emerald-500/20 text-emerald-300 border-l-2 border-emerald-400",
  teal:    "bg-teal-500/20 text-teal-300 border-l-2 border-teal-400",
  indigo:  "bg-indigo-500/20 text-indigo-300 border-l-2 border-indigo-400",
  green:   "bg-green-500/20 text-green-300 border-l-2 border-green-400",
  amber:   "bg-amber-500/20 text-amber-300 border-l-2 border-amber-400",
  rose:    "bg-rose-500/20 text-rose-300 border-l-2 border-rose-400",
  orange:  "bg-orange-500/20 text-orange-300 border-l-2 border-orange-400",
  cyan:    "bg-cyan-500/20 text-cyan-300 border-l-2 border-cyan-400",
};

const iconColorMap = {
  violet:  "text-violet-400",
  blue:    "text-blue-400",
  emerald: "text-emerald-400",
  teal:    "text-teal-400",
  indigo:  "text-indigo-400",
  green:   "text-green-400",
  amber:   "text-amber-400",
  rose:    "text-rose-400",
  orange:  "text-orange-400",
  cyan:    "text-cyan-400",
};

function NavLink({ link, pathname, onClick }) {
  const isActive = pathname === link.href;
  const Icon = link.icon;
  return (
    <Link
      href={link.href}
      onClick={onClick}
      className={`flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 ${
        isActive
          ? activeColorMap[link.color]
          : "text-slate-400 hover:bg-white/5 hover:text-white"
      }`}
    >
      <Icon size={16} className={isActive ? iconColorMap[link.color] : "text-slate-500"} />
      <span className="flex-1">{link.name}</span>
      {isActive && <ChevronRight size={12} className="opacity-50" />}
    </Link>
  );
}

function SidebarInner({ pathname, theme, setTheme, onLinkClick, onLogout, session }) {
  return (
    <div className="flex flex-col h-full">
      {/* Logo / brand */}
      <div className="px-5 py-5 border-b border-white/10">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center text-white font-bold text-lg shadow-lg shadow-violet-500/30">
            💻
          </div>
          <div>
            <div className="font-bold text-sm text-white leading-tight">IPT Computer Center</div>
            <div className="text-[10px] font-semibold text-violet-400 leading-tight uppercase tracking-wider">Teacher Portal</div>
          </div>
        </div>

        {/* Teacher name chip */}
        {session?.user?.name && (
          <div className="mt-4 flex items-center gap-2.5 px-3 py-2 rounded-xl bg-white/5 border border-white/10">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-400 to-indigo-500 flex items-center justify-center text-xs font-bold text-white shrink-0">
              {session.user.name.charAt(0).toUpperCase()}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">{session.user.name}</p>
              <p className="text-[10px] text-slate-400 truncate">{session.user.department}</p>
            </div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-0.5">
        {navLinks.map((link) => (
          <NavLink key={link.href} link={link} pathname={pathname} onClick={onLinkClick} />
        ))}
      </nav>

      {/* Bottom actions */}
      <div className="px-3 py-4 border-t border-white/10 space-y-1">
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="w-full flex items-center justify-between px-4 py-2.5 rounded-xl text-sm font-medium text-slate-400 hover:bg-white/5 hover:text-white transition-all"
        >
          <span className="flex items-center gap-3">
            {theme === "dark"
              ? <Sun size={15} className="text-amber-400" />
              : <Moon size={15} className="text-slate-400" />}
            {theme === "dark" ? "Light Mode" : "Dark Mode"}
          </span>
          <div className={`w-9 h-5 rounded-full relative transition-colors shadow-inner ${theme === "dark" ? "bg-violet-500" : "bg-slate-600"}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${theme === "dark" ? "left-4" : "left-0.5"}`} />
          </div>
        </button>

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium text-red-400 hover:bg-red-500/10 hover:text-red-300 transition-all"
        >
          <LogOut size={15} /> Logout
        </button>
      </div>
    </div>
  );
}

export default function TeacherLayout({ children }) {
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const router   = useRouter();
  const { data: session } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  // ── Single-active-session guard ─────────────────────────────────────────
  const { displaced } = useSessionGuard(session?.accessToken);

  // Close sidebar on route change
  useEffect(() => { setMobileOpen(false); }, [pathname]);

  // Lock body scroll when mobile sidebar is open
  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);

  const handleLogout = useCallback(async () => {
    const confirm = await Swal.fire({
      title: "Logout?",
      html: `<span style="color:#94a3b8;">Are you sure you want to sign out?</span>`,
      icon: "warning", showCancelButton: true,
      confirmButtonText: "Yes, Logout", cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626", cancelButtonColor: "#64748b",
      background: "#1e293b", color: "#f1f5f9",
    });
    if (!confirm.isConfirmed) return;
    await signOut({ redirect: false });
    router.push("/");
  }, [router]);

  const currentPage = navLinks.find((l) => l.href === pathname)?.name || "Teacher Portal";

  return (
    <div className="flex min-h-screen bg-slate-100 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 transition-colors duration-200">

      {/* ── Session displaced popup — rendered above everything ── */}
      <SessionExpiredModal open={displaced} />

      {/* ── Desktop sidebar: dark gradient ── */}
      <aside className="w-64 shrink-0 hidden md:flex flex-col bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-r border-white/5 shadow-xl">
        <SidebarInner
          pathname={pathname} theme={theme} setTheme={setTheme}
          onLinkClick={undefined} onLogout={handleLogout} session={session}
        />
      </aside>

      {/* ── Mobile overlay ── */}
      <div
        className={`fixed inset-0 z-50 md:hidden transition-opacity duration-300 ${
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
      >
        <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" onClick={closeMobile} />
        <aside
          className={`absolute left-0 top-0 h-full w-64 flex flex-col bg-gradient-to-b from-slate-900 via-slate-900 to-slate-950 border-r border-white/5 shadow-2xl transition-transform duration-300 ease-out ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          <button
            onClick={closeMobile}
            className="absolute top-4 right-4 z-10 p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
          >
            <X size={14} />
          </button>
          <SidebarInner
            pathname={pathname} theme={theme} setTheme={setTheme}
            onLinkClick={closeMobile} onLogout={handleLogout} session={session}
          />
        </aside>
      </div>

      {/* ── Main content ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Header */}
        <header className="h-14 bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-slate-200 dark:border-white/5 sticky top-0 z-40 flex items-center justify-between px-4 md:px-6 shadow-sm">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 dark:text-slate-400 transition-colors"
            >
              <Menu size={16} />
            </button>
            <div>
              <h1 className="text-sm font-bold text-slate-800 dark:text-white leading-tight">{currentPage}</h1>
              <p className="text-[10px] text-violet-500 dark:text-violet-400 font-semibold uppercase tracking-wider leading-tight">Teacher Portal</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell token={session?.accessToken} role="teacher" />
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-2 rounded-xl border border-slate-200 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/5 text-slate-500 dark:text-slate-400 transition-colors"
            >
              {theme === "dark" ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
