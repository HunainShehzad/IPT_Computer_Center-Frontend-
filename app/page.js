"use client";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Swal from "sweetalert2";

export default function Login() {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    const res = await signIn("credentials", {
      username,
      password,
      redirect: false,
    });

    if (res?.ok) {
      const isAdmin = username.toLowerCase() === "admin";

      await Swal.fire({
        icon: "success",
        title: "Welcome Back! 👋",
        html: `
          <div style="font-size:14px; color:#94a3b8; line-height:1.8;">
            <div style="font-size:18px; font-weight:bold; color:#60a5fa; margin-bottom:6px;">
              IPT Computer Center
            </div>
            <div>Logged in as <strong style="color:#f1f5f9;">${isAdmin ? "Admin" : "Teacher"}</strong></div>
          </div>
        `,
        timer: 1800,
        timerProgressBar: true,
        showConfirmButton: false,
        background: "#1e293b",
        color: "#f1f5f9",
        width: "360px",
      });

      router.push(isAdmin ? "/dashboard" : "/teacher");
    } else {
      setLoading(false);
      Swal.fire({
        icon: "error",
        title: "Login Failed",
        text: "Invalid username or password. Please try again.",
        confirmButtonColor: "#3b82f6",
        background: "#1e293b",
        color: "#f1f5f9",
      });
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-zinc-950 p-4 transition-colors">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-xl">
        <div className="space-y-1 text-center">
          <div className="text-3xl mb-2">💻</div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">
            IPT Computer Center
          </h1>
          <p className="text-sm text-blue-600 dark:text-blue-400 font-semibold">Student Management Portal</p>
          <p className="text-xs text-slate-400 dark:text-zinc-500 pt-1">Sign in with your credentials</p>
        </div>

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Username</label>
            <input type="text" value={username} onChange={(e) => setUsername(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter username" required />
          </div>
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 dark:text-zinc-500 mb-1">Password</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
              placeholder="Enter password" required />
          </div>
          <button type="submit" disabled={loading}
            className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-lg text-sm transition-colors shadow">
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div className="text-center pt-1">
          <a href="/forgot-password"
            className="text-xs text-slate-400 dark:text-zinc-500 hover:text-blue-500 dark:hover:text-blue-400 transition-colors">
            Forgot password? (Teachers only)
          </a>
        </div>
      </div>
    </div>
  );
}
