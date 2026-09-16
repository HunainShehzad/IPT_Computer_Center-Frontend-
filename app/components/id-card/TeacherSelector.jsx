"use client";

/**
 * TeacherSelector.jsx
 *
 * Single-teacher search + select UI for Staff ID Card generation.
 * Calls the /api/id-card/teachers endpoint with a debounced query.
 *
 * Props:
 *   token           — accessToken string
 *   onSelect(teacher) — called when a teacher row is clicked
 *   selectedId      — _id of currently selected teacher (for highlight)
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { Search, User, Loader2 } from "lucide-react";

const BASE = process.env.NEXT_PUBLIC_API_URL;

export default function TeacherSelector({ token, onSelect, selectedId }) {
  const [query,    setQuery]    = useState("");
  const [results,  setResults]  = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState("");
  const [open,     setOpen]     = useState(false);

  const debounceRef = useRef(null);
  const inputRef    = useRef(null);

  const search = useCallback(
    async (q) => {
      if (!q.trim()) {
        setResults([]);
        setOpen(false);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `${BASE}/api/id-card/teachers?q=${encodeURIComponent(q)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error("Search failed");
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
        setOpen(true);
      } catch (err) {
        setError(err.message || "Search error");
        setResults([]);
      } finally {
        setLoading(false);
      }
    },
    [token]
  );

  useEffect(() => {
    clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => search(query), 350);
    return () => clearTimeout(debounceRef.current);
  }, [query, search]);

  function handleSelect(teacher) {
    onSelect(teacher);
    setQuery(teacher.name);
    setOpen(false);
  }

  function handleClear() {
    setQuery("");
    setResults([]);
    setOpen(false);
    onSelect(null);
    inputRef.current?.focus();
  }

  return (
    <div className="relative">
      {/* Search input */}
      <div className="relative flex items-center">
        <Search
          size={15}
          className="absolute left-3 text-slate-400 dark:text-zinc-500 pointer-events-none"
        />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => { if (results.length) setOpen(true); }}
          placeholder="Search staff by name…"
          className="w-full pl-9 pr-9 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />
        {loading && (
          <Loader2
            size={15}
            className="absolute right-3 animate-spin text-blue-500"
          />
        )}
        {!loading && query && (
          <button
            onClick={handleClear}
            className="absolute right-3 text-slate-400 hover:text-red-500 transition-colors font-bold text-base leading-none"
          >
            ×
          </button>
        )}
      </div>

      {/* Error */}
      {error && (
        <p className="mt-1 text-xs text-red-500">{error}</p>
      )}

      {/* Dropdown results */}
      {open && results.length > 0 && (
        <div className="absolute z-50 mt-1 w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-xl max-h-64 overflow-y-auto">
          {results.map((t) => (
            <button
              key={t._id}
              onClick={() => handleSelect(t)}
              className={`w-full text-left px-4 py-3 text-sm hover:bg-slate-50 dark:hover:bg-zinc-800 transition-colors flex items-start gap-3 border-b border-slate-100 dark:border-zinc-800 last:border-0 ${
                selectedId === t._id
                  ? "bg-blue-50 dark:bg-blue-500/10"
                  : ""
              }`}
            >
              <div className="mt-0.5 p-1.5 rounded-full bg-slate-100 dark:bg-zinc-800 shrink-0">
                <User size={12} className="text-slate-500 dark:text-zinc-400" />
              </div>
              <div className="min-w-0">
                <p className="font-semibold text-slate-900 dark:text-zinc-100 truncate">
                  {t.name}
                </p>
                <p className="text-xs text-slate-400 dark:text-zinc-500 truncate mt-0.5">
                  {t.department || "No department assigned"}
                </p>
                <p className="text-xs text-slate-400 dark:text-zinc-500 truncate mt-0.5">
                  {t.username || "No username"}
                </p>
              </div>
              <span
                className={`ml-auto text-xs px-2 py-0.5 rounded-full shrink-0 font-semibold ${
                  t.status === "active"
                    ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400"
                    : "bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400"
                }`}
              >
                {t.status}
              </span>
            </button>
          ))}
        </div>
      )}

      {open && !loading && query && results.length === 0 && (
        <div className="absolute z-50 mt-1 w-full bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-700 rounded-xl shadow-lg px-4 py-3 text-sm text-slate-400 dark:text-zinc-500">
          No staff found for &quot;{query}&quot;
        </div>
      )}
    </div>
  );
}