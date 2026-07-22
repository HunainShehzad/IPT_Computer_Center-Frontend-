"use client";
import { useSession } from "next-auth/react";
import { useEffect, useState } from "react";
import { GraduationCap } from "lucide-react";
import { fetchBatches } from "@/lib/api";

export default function TeacherBatches() {
  const { data: session } = useSession();
  const token = session?.accessToken;
  const [batches, setBatches] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!session?.user?.assignedBatches?.length || !token) { setLoading(false); return; }
    fetchBatches(null, token)
      .then((all) => {
        const mine = all.filter((b) => session.user.assignedBatches.includes(b._id));
        setBatches(mine);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [session, token]);

  return (
    <div className="p-4 sm:p-6 max-w-3xl mx-auto space-y-6 text-slate-900 dark:text-zinc-50">
      <div className="border-b border-slate-200 dark:border-zinc-800 pb-4">
        <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2"><GraduationCap size={22} className="text-amber-500" /> My Batches</h1>
        <p className="text-sm text-slate-500 dark:text-zinc-400 mt-1">Batches assigned to you by admin.</p>
      </div>
      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading...</div>
      ) : batches.length === 0 ? (
        <div className="text-center py-12 text-slate-400 border border-dashed border-slate-200 dark:border-zinc-800 rounded-2xl">No batches assigned yet.</div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          {batches.map((b) => (
            <div key={b._id} className="bg-white dark:bg-zinc-900 border border-slate-200 dark:border-zinc-800 rounded-2xl p-5 shadow-sm">
              <div className="font-bold text-lg">{b.name}</div>
              <div className="text-sm text-slate-500 dark:text-zinc-400 mt-1">🕐 {b.timing}</div>
              {b.department && <div className="text-xs text-amber-600 dark:text-amber-400 mt-1 font-semibold">📚 {b.department}</div>}
              <span className={`text-xs px-2 py-1 rounded-full font-semibold mt-2 inline-block ${b.status === "active" ? "bg-green-100 dark:bg-green-500/15 text-green-700 dark:text-green-400" : "bg-amber-100 dark:bg-amber-500/15 text-amber-700 dark:text-amber-400"}`}>{b.status}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
