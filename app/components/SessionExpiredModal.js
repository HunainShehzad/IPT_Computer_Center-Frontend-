"use client";
/**
 * SessionExpiredModal
 *
 * Shown when the backend signals SESSION_DISPLACED — i.e. the user's account
 * has been logged in on another device and this session is now invalid.
 *
 * Design rules (from spec):
 *  - Title:   "Session Expired"
 *  - Message: "Your account has been logged in on another device.
 *              For security reasons, this device has been signed out automatically."
 *  - Button:  "Logout" (one button only)
 *  - No Cancel / No Close (X) button
 *  - User cannot interact with the page until they click Logout
 */

import { signOut } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ShieldAlert } from "lucide-react";

export default function SessionExpiredModal({ open }) {
  const router  = useRouter();
  const [busy, setBusy] = useState(false);

  if (!open) return null;

  const handleLogout = async () => {
    if (busy) return;
    setBusy(true);
    await signOut({ redirect: false });
    router.replace("/");
  };

  return (
    /* Full-screen backdrop — pointer-events block everything underneath */
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4"
      style={{ background: "rgba(0,0,0,0.75)", backdropFilter: "blur(6px)" }}
      /* Prevent any click from leaking through to page content */
      onMouseDown={(e) => e.stopPropagation()}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-red-500/30 bg-slate-900 shadow-2xl shadow-red-900/40 overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
      >
        {/* Top accent bar */}
        <div className="h-1 w-full bg-gradient-to-r from-red-600 via-rose-500 to-red-600" />

        <div className="px-8 py-8 flex flex-col items-center text-center gap-5">
          {/* Icon */}
          <div className="w-16 h-16 rounded-full bg-red-500/15 border border-red-500/30 flex items-center justify-center">
            <ShieldAlert size={32} className="text-red-400" />
          </div>

          {/* Title */}
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight">
              Session Expired
            </h2>
          </div>

          {/* Message */}
          <p className="text-sm text-slate-400 leading-relaxed max-w-[280px]">
            Your account has been logged in on another device.
            <br />
            <span className="text-slate-300">
              For security reasons, this device has been signed out automatically.
            </span>
          </p>

          {/* Single action button — no cancel, no close */}
          <button
            onClick={handleLogout}
            disabled={busy}
            className="mt-1 w-full py-3 rounded-xl bg-red-600 hover:bg-red-700 disabled:opacity-60 disabled:cursor-not-allowed text-white font-semibold text-sm transition-colors shadow-lg shadow-red-900/30 focus:outline-none focus:ring-2 focus:ring-red-500 focus:ring-offset-2 focus:ring-offset-slate-900"
          >
            {busy ? "Signing out…" : "Logout"}
          </button>
        </div>
      </div>
    </div>
  );
}
