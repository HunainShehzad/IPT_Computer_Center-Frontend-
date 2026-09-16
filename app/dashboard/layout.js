"use client";
import { useTheme } from "next-themes";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect, useRef, useCallback } from "react";
import { signOut, useSession } from "next-auth/react";
import Swal from "sweetalert2";
import {
  Sun, Moon, Menu, X, ChevronDown, LayoutDashboard,
  GraduationCap, UserPlus, Users, Calendar, ClipboardList,
  CreditCard, FileText, Printer, LogOut, BookOpen, Bell,
  DollarSign, BarChart2, Activity
} from "lucide-react";
import NotificationBell from "@/app/components/NotificationBell";
import SessionExpiredModal from "@/app/components/SessionExpiredModal";
import { useSessionGuard } from "@/app/hooks/useSessionGuard";

const navGroups = [
  {
    label: "Overview",
    single: true,
    href: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    label: "Students",
    icon: Users,
    links: [
      { label: "Manage Batches", href: "/dashboard/batches",  icon: GraduationCap },
      { label: "New Admission",  href: "/dashboard/students", icon: UserPlus },
    ],
  },
  {
    label: "Teachers",
    icon: Users,
    links: [
      { label: "Manage Teachers",      href: "/dashboard/teachers",            icon: Users        },
      { label: "Teacher Attendance",   href: "/dashboard/teacher-attendance",  icon: Calendar     },
      { label: "Teacher Salary",       href: "/dashboard/teacher-salary",      icon: DollarSign   },
    ],
  },
  {
    label: "Attendance",
    icon: Calendar,
    links: [
      { label: "Attendance Grid",   href: "/dashboard/attendance",        icon: Calendar },
      { label: "Attendance Report", href: "/dashboard/attendance-report", icon: ClipboardList },
    ],
  },
  {
    label: "Fees",
    icon: CreditCard,
    links: [
      { label: "Fees Ledger",         href: "/dashboard/fees",       icon: CreditCard },
      { label: "Fee Report",          href: "/dashboard/fee-report", icon: FileText   },
      { label: "Financial Analytics", href: "/dashboard/analytics",  icon: BarChart2  },
    ],
  },
  {
    label: "Reports",
    icon: Printer,
    links: [
      { label: "Student Records", href: "/dashboard/history",     icon: BookOpen },
      { label: "Bulk Report",     href: "/dashboard/bulk-report", icon: Printer },
    ],
  },
  {
    label: "ID Cards",
    single: true,
    href: "/dashboard/id-cards",
    icon: CreditCard,
  },
  {
    label: "Notifications",
    single: true,
    href: "/dashboard/notifications",
    icon: Bell,
  },
  {
    label: "Login Activity",
    single: true,
    href: "/dashboard/login-activity",
    icon: Activity,
  },
];

// ── SidebarGroup is defined OUTSIDE DashboardLayout so it is never remounted
// on parent re-renders (e.g. when mobileOpen toggles).  Its own open/closed
// state therefore persists correctly between renders.
function SidebarGroup({ group, pathname, onLinkClick }) {
  const isAnyChildActive = group.links?.some((l) => pathname === l.href);
  const [open, setOpen] = useState(isAnyChildActive);

  // Re-open the group whenever the active path falls inside it (e.g. after
  // navigating via the address bar).
  useEffect(() => {
    if (isAnyChildActive) setOpen(true);
  }, [isAnyChildActive]);

  if (group.single) {
    const active = pathname === group.href;
    return (
      <Link
        href={group.href}
        onClick={onLinkClick}
        className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
          active
            ? "bg-blue-50 text-blue-600 border border-blue-100 shadow-sm"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        }`}
      >
        <div className={`p-1.5 rounded-lg ${active ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-500"}`}>
          <group.icon size={14} />
        </div>
        {group.label}
      </Link>
    );
  }

  return (
    <div>
      {/* Toggle button — does NOT call onLinkClick so the sidebar stays open */}
      <button
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all ${
          isAnyChildActive
            ? "text-blue-600 bg-blue-50/60"
            : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
        }`}
      >
        <div className={`p-1.5 rounded-lg ${isAnyChildActive ? "bg-blue-100 text-blue-600" : "bg-slate-100 text-slate-500"}`}>
          <group.icon size={14} />
        </div>
        <span className="flex-1 text-left">{group.label}</span>
        <ChevronDown
          size={14}
          className={`transition-transform duration-200 opacity-50 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div className="ml-4 mt-0.5 pl-3 border-l-2 border-slate-100 space-y-0.5">
          {group.links.map((link) => {
            const active = pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={onLinkClick}
                className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm font-medium transition-all ${
                  active
                    ? "bg-blue-50 text-blue-600 font-semibold"
                    : "text-slate-500 hover:bg-slate-50 hover:text-slate-800"
                }`}
              >
                <link.icon size={13} className={active ? "text-blue-500" : "text-slate-400"} />
                {link.label}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ── Sidebar content (also defined outside so it is stable) ───────────────────
function SidebarInner({ pathname, theme, setTheme, onLinkClick, onLogout }) {
  return (
    <div className="flex flex-col h-full">
      {/* Logo */}
      <div className="h-16 flex items-center px-5 gap-3 border-b border-slate-100 shrink-0">
        <div className="w-9 h-9 rounded-xl bg-blue-600 flex items-center justify-center text-white font-bold text-base shadow">
          💻
        </div>
        <div>
          <div className="font-bold text-sm text-slate-800 leading-tight">IPT Computer Center</div>
          <div className="text-[10px] text-slate-400 leading-tight">SMS Portal</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navGroups.map((group) => (
          <SidebarGroup
            key={group.label}
            group={group}
            pathname={pathname}
            onLinkClick={onLinkClick}
          />
        ))}
      </nav>

      {/* Bottom */}
      <div className="p-3 border-t border-slate-100 space-y-1 shrink-0">
        <button
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium text-slate-600 hover:bg-slate-50 transition-all"
        >
          <span className="flex items-center gap-3">
            <div className="p-1.5 rounded-lg bg-slate-100">
              {theme === "dark"
                ? <Sun  size={14} className="text-amber-500" />
                : <Moon size={14} className="text-slate-500" />}
            </div>
            {theme === "dark" ? "Light Mode" : "Dark Mode"}
          </span>
          <div className={`w-9 h-5 rounded-full relative transition-colors shadow-inner ${theme === "dark" ? "bg-blue-500" : "bg-slate-200"}`}>
            <span className={`absolute top-0.5 w-4 h-4 rounded-full bg-white shadow transition-all ${theme === "dark" ? "left-4" : "left-0.5"}`} />
          </div>
        </button>

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-red-500 hover:bg-red-50 transition-all"
        >
          <div className="p-1.5 rounded-lg bg-red-50">
            <LogOut size={14} className="text-red-400" />
          </div>
          Logout
        </button>
      </div>
    </div>
  );
}

export default function DashboardLayout({ children }) {
  const { theme, setTheme } = useTheme();
  const pathname = usePathname();
  const router = useRouter();
  const { data: session } = useSession();

  // ── Single-active-session guard ─────────────────────────────────────────
  const { displaced } = useSessionGuard(session?.accessToken);

  // ── Mobile sidebar state ────────────────────────────────────────────────
  const [mobileOpen, setMobileOpen] = useState(false);

  // Close sidebar on route change (handles browser back/forward too)
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Prevent body scroll when mobile sidebar is open
  useEffect(() => {
    if (mobileOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => { document.body.style.overflow = ""; };
  }, [mobileOpen]);

  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const openMobile  = useCallback(() => setMobileOpen(true),  []);

  const handleLogout = useCallback(async () => {
    const result = await Swal.fire({
      title: "Sign out?",
      html: `<span style="color:#94a3b8;font-size:14px;">You will be redirected to the login page.</span>`,
      icon: "warning", showCancelButton: true,
      confirmButtonText: "Yes, Logout", cancelButtonText: "Cancel",
      confirmButtonColor: "#dc2626", cancelButtonColor: "#64748b",
      background: "#1e293b", color: "#f1f5f9",
    });
    if (!result.isConfirmed) return;
    await signOut({ redirect: false });
    router.push("/");
  }, [router]);

  const currentPage = navGroups
    .flatMap((g) => g.single ? [{ label: g.label, href: g.href }] : (g.links || []))
    .find((l) => l.href === pathname)?.label || "Dashboard";

  return (
    <div className="flex min-h-screen bg-slate-50 dark:bg-zinc-950 text-slate-900 dark:text-zinc-50 transition-colors duration-200">

      {/* ── Session displaced popup — rendered above everything ── */}
      <SessionExpiredModal open={displaced} />

      {/* ── Desktop sidebar ── */}
      <aside className="w-64 shrink-0 hidden md:flex flex-col bg-white dark:bg-zinc-900 border-r border-slate-100 dark:border-zinc-800 shadow-sm">
        <SidebarInner
          pathname={pathname}
          theme={theme}
          setTheme={setTheme}
          onLinkClick={undefined}
          onLogout={handleLogout}
        />
      </aside>

      {/* ── Mobile sidebar overlay ── */}
      {/* The overlay is always in the DOM on mobile so the slide-in CSS
          transition works. Visibility is toggled via translate classes. */}
      <div
        className={`fixed inset-0 z-50 md:hidden transition-opacity duration-300 ${
          mobileOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
        }`}
        aria-hidden={!mobileOpen}
      >
        {/* Backdrop */}
        <div
          className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
          onClick={closeMobile}
        />

        {/* Drawer */}
        <aside
          className={`absolute left-0 top-0 h-full w-64 bg-white dark:bg-zinc-900 border-r border-slate-100 dark:border-zinc-800 shadow-xl flex flex-col transition-transform duration-300 ease-out ${
            mobileOpen ? "translate-x-0" : "-translate-x-full"
          }`}
          onClick={(e) => e.stopPropagation()}
        >
          {/* Close button */}
          <button
            onClick={closeMobile}
            aria-label="Close menu"
            className="absolute top-4 right-4 z-10 p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-slate-500 transition-colors"
          >
            <X size={14} />
          </button>

          <SidebarInner
            pathname={pathname}
            theme={theme}
            setTheme={setTheme}
            onLinkClick={closeMobile}
            onLogout={handleLogout}
          />
        </aside>
      </div>

      {/* ── Main area ── */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Header */}
        <header className="h-14 bg-white dark:bg-zinc-900 border-b border-slate-100 dark:border-zinc-800 sticky top-0 z-40 flex items-center justify-between px-4 md:px-6 shadow-sm">
          <div className="flex items-center gap-3">
            {/* Hamburger — mobile only */}
            <button
              onClick={openMobile}
              aria-label="Open menu"
              className="md:hidden p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-500 transition-colors"
            >
              <Menu size={16} />
            </button>
            {/* Page title */}
            <div>
              <h1 className="text-sm font-bold text-slate-800 dark:text-zinc-100 leading-tight">{currentPage}</h1>
              <p className="text-[10px] text-slate-400 dark:text-zinc-500 leading-tight">IPT Computer Center</p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <NotificationBell token={session?.accessToken} role="admin" />
            <button
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="p-2 rounded-xl border border-slate-200 dark:border-zinc-700 hover:bg-slate-50 dark:hover:bg-zinc-800 text-slate-500 dark:text-zinc-400 transition-colors"
            >
              {theme === "dark" ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        {/* Page content */}
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  );
}
