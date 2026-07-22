"use client";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { Search, Users } from "lucide-react";
import { fetchStudents } from "@/lib/api";

export default function TeacherStudents() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const [students, setStudents] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.user?.assignedBatches?.length || !token) { setLoading(false); return; }
    Promise.all(
      session.user.assignedBatches.map((bId) => fetchStudents(bId, { activeOnly: true }, token))
    ).then((results) => {
      setStudents(results.flat());
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [session, token]);

  const filtered = students.filter((s) =>
    s.name.toLowerCase().includes(search.toLowerCase()) || s.phone.includes(search)
  );

  return (
    <div className="p-4 sm:p-6 max-w-4xl mx-auto space-y-6 text-slate-900 dark:text-zinc-50">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4 flex items-center justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><Users size={22} className="text-amber-500" /> My Students</h1>
          <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Students from your assigned batches.</p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search name or phone..."
            className="w-full pl-8 pr-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 focus:outline-none focus:ring-2 focus:ring-amber-500" />
        </div>
      </div>
      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading...</div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-12 text-slate-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl">No students found.</div>
      ) : (
        <div className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl shadow-sm overflow-hidden">
          <table className="w-full text-sm text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-zinc-800 text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-zinc-500 border-b border-slate-200 dark:border-zinc-700">
                <th className="p-4">#</th><th className="p-4">Name</th><th className="p-4">Phone</th><th className="p-4">Admission</th><th className="p-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-zinc-800">
              {filtered.map((s, i) => (
                <tr key={s._id} className="hover:bg-slate-50/50 dark:hover:bg-zinc-800/30 transition-colors">
                  <td className="p-4 text-slate-400">{i + 1}</td>
                  <td className="p-4 font-semibold">{s.name}</td>
                  <td className="p-4 text-slate-500 dark:text-zinc-400">{s.phone}</td>
                  <td className="p-4 text-slate-500 dark:text-zinc-400 text-xs">{s.admissionDate || "—"}</td>
                  <td className="p-4">
                    <span className={`text-xs px-2 py-1 rounded-full font-semibold ${s.status === "active" ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400" : "bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400"}`}>{s.status}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
