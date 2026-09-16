"use client";

/**
 * StudentMultiSelector.jsx
 *
 * Multi-student selection panel for bulk A4 printing.
 *
 * Props:
 *   token              — accessToken string
 *   selectedStudents   — array of fully-hydrated student objects
 *   onSelectionChange  — called with the updated array
 */

import { useState, useEffect, useRef, useCallback } from "react";
import { Search, User, Loader2, X, CheckSquare, Square, Users } from "lucide-react";

const BASE = process.env.NEXT_PUBLIC_API_URL;

export default function StudentMultiSelector({ token, selectedStudents, onSelectionChange }) {
  const [query,   setQuery]   = useState("");
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error,   setError]   = useState("");

  const debounceRef = useRef(null);

  const selectedIds = new Set(selectedStudents.map((s) => s._id));

  const search = useCallback(
    async (q) => {
      if (!q.trim()) {
        setResults([]);
        return;
      }
      setLoading(true);
      setError("");
      try {
        const res = await fetch(
          `${BASE}/api/id-card/students?q=${encodeURIComponent(q)}`,
          { headers: { Authorization: `Bearer ${token}` } }
        );
        if (!res.ok) throw new Error("Search failed");
        const data = await res.json();
        setResults(Array.isArray(data) ? data : []);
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

  function toggleStudent(student) {
    if (selectedIds.has(student._id)) {
      onSelectionChange(selectedStudents.filter((s) => s._id !== student._id));
    } else {
      onSelectionChange([...selectedStudents, student]);
    }
  }

  function selectAll() {
    const toAdd = results.filter((r) => !selectedIds.has(r._id));
    onSelectionChange([...selectedStudents, ...toAdd]);
  }

  function removeSelected(id) {
    onSelectionChange(selectedStudents.filter((s) => s._id !== id));
  }

  function clearAll() {
    onSelectionChange([]);
  }

  return (
    <div className="space-y-4">
      {/* Search bar */}
      <div className="relative flex items-center">
        <Search
          size={15}
          className="absolute left-3 text-slate-400 dark:text-zinc-500 pointer-events-none"
        />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search students to add…"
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
            onClick={() => { setQuery(""); setResults([]); }}
            className="absolute right-3 text-slate-400 hover:text-red-500 transition-colors font-bold text-base leading-none"
          >
            ×
          </button>
        )}
      </div>

      {error && <p className="text-xs text-red-500">{error}</p>}

      {/* Search results */}
      {results.length > 0 && (
        <div className="border border-slate-200 dark:border-zinc-700 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500">
              Results ({results.length})
            </span>
            <button
              onClick={selectAll}
              className="flex items-center gap-1 text-xs text-blue-600 dark:text-blue-400 hover:text-blue-700 font-semibold"
            >
              <CheckSquare size={12} /> Select All
            </button>
          </div>
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800">
            {results.map((s) => {
              const isSelected = selectedIds.has(s._id);
              return (
                <button
                  key={s._id}
                  onClick={() => toggleStudent(s)}
                  className={`w-full text-left px-4 py-2.5 text-sm flex items-center gap-3 transition-colors ${
                    isSelected
                      ? "bg-blue-50 dark:bg-blue-500/10"
                      : "hover:bg-slate-50 dark:hover:bg-zinc-800"
                  }`}
                >
                  {isSelected ? (
                    <CheckSquare size={14} className="text-blue-600 dark:text-blue-400 shrink-0" />
                  ) : (
                    <Square size={14} className="text-slate-300 dark:text-zinc-600 shrink-0" />
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold text-slate-900 dark:text-zinc-100 truncate text-xs">
                      {s.name}
                    </p>
                    <p className="text-xs text-slate-400 dark:text-zinc-500 truncate">
                      {s.batch ? `${s.batch.name} · ${s.batch.timing}` : "No batch"}
                    </p>
                  </div>
                  <span
                    className={`text-xs px-2 py-0.5 rounded-full shrink-0 font-semibold ${
                      s.status === "active"
                        ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400"
                        : "bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400"
                    }`}
                  >
                    {s.status}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Selected students */}
      {selectedStudents.length > 0 && (
        <div className="border border-slate-200 dark:border-zinc-700 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between px-3 py-2 bg-slate-50 dark:bg-zinc-800 border-b border-slate-200 dark:border-zinc-700">
            <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 flex items-center gap-1.5">
              <Users size={12} />
              Selected ({selectedStudents.length})
              <span className="text-slate-300 dark:text-zinc-600">
                · {Math.ceil(selectedStudents.length / 6)} A4 page{Math.ceil(selectedStudents.length / 6) !== 1 ? "s" : ""}
              </span>
            </span>
            <button
              onClick={clearAll}
              className="text-xs text-red-500 hover:text-red-600 font-semibold flex items-center gap-1"
            >
              <X size={11} /> Clear All
            </button>
          </div>
          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-zinc-800">
            {selectedStudents.map((s, i) => (
              <div
                key={s._id}
                className="flex items-center gap-3 px-4 py-2 text-sm"
              >
                <span className="w-5 h-5 rounded-full bg-blue-600 text-white text-xs font-bold flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-slate-900 dark:text-zinc-100 truncate text-xs">
                    {s.name}
                  </p>
                  <p className="text-xs text-slate-400 dark:text-zinc-500 truncate">
                    {s.batch ? `${s.batch.name} · ${s.batch.timing}` : "No batch"}
                  </p>
                </div>
                <button
                  onClick={() => removeSelected(s._id)}
                  className="text-slate-300 dark:text-zinc-600 hover:text-red-500 transition-colors p-1 rounded shrink-0"
                >
                  <X size={12} />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {!loading && query && results.length === 0 && (
        <p className="text-xs text-slate-400 dark:text-zinc-500 text-center py-2">
          No students found for &quot;{query}&quot;
        </p>
      )}
    </div>
  );
}
