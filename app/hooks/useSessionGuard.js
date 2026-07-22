"use client";
/**
 * useSessionGuard
 *
 * Polls /api/sessions/validate every POLL_INTERVAL_MS milliseconds.
 * When the backend signals the session is no longer active (displaced by a
 * new login on another device), it sets `displaced = true` which the caller
 * uses to show the SessionExpiredModal.
 *
 * Usage:
 *   const { displaced } = useSessionGuard(session?.accessToken);
 *
 * The hook is a no-op when:
 *   - `token` is null / undefined (user not logged in)
 *   - the browser tab is hidden (uses visibilitychange to pause/resume)
 *
 * Once `displaced` is true it stays true — the modal must not be dismissable.
 */

import { useEffect, useRef, useState } from "react";

const POLL_INTERVAL_MS = 15_000; // 15 seconds
const API_BASE         = process.env.NEXT_PUBLIC_API_URL || "";

export function useSessionGuard(token) {
  const [displaced, setDisplaced] = useState(false);
  const timerRef                  = useRef(null);
  const activeRef                 = useRef(true); // tracks tab visibility

  useEffect(() => {
    // Nothing to guard if there's no token
    if (!token) return;

    // Don't re-run polling once already displaced
    if (displaced) return;

    async function check() {
      if (!activeRef.current) return; // tab is hidden — skip

      try {
        const res = await fetch(`${API_BASE}/api/sessions/validate`, {
          method:  "GET",
          headers: { Authorization: `Bearer ${token}` },
          cache:   "no-store",
        });

        if (res.ok) return; // { valid: true } — all good

        const data = await res.json().catch(() => ({}));
        const code = data?.code ?? "";

        // Any of these codes means this session has been invalidated
        if (
          code === "SESSION_DISPLACED" ||
          code === "SESSION_EXPIRED"   ||
          code === "SESSION_LOGGED_OUT"
        ) {
          setDisplaced(true);
        }
      } catch {
        // Network error — don't trigger logout; could be a brief outage
      }
    }

    // Run immediately, then on the interval
    check();
    timerRef.current = setInterval(check, POLL_INTERVAL_MS);

    // Pause when the tab is hidden, resume (and check immediately) on return
    function handleVisibility() {
      if (document.hidden) {
        activeRef.current = false;
        clearInterval(timerRef.current);
      } else {
        activeRef.current = true;
        check();
        timerRef.current = setInterval(check, POLL_INTERVAL_MS);
      }
    }

    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      clearInterval(timerRef.current);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return { displaced };
}
