"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Mail, KeyRound, Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import Swal from "sweetalert2";
import { sendForgotPasswordOtp, resetPassword } from "@/lib/api";

const STEPS = { EMAIL: 1, OTP: 2, PASSWORD: 3, DONE: 4 };

export default function ForgotPassword() {
  const router = useRouter();
  const [step, setStep] = useState(STEPS.EMAIL);
  const [email, setEmail] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [loading, setLoading] = useState(false);

  // ── Step 1: Send OTP ────────────────────────────────────────────────────
  const handleSendOtp = async (e) => {
    e.preventDefault();
    if (!email.trim()) return;
    setLoading(true);
    try {
      await sendForgotPasswordOtp(email);
      setStep(STEPS.OTP);
      Swal.fire({
        icon: "success", title: "OTP Sent!",
        html: `<span style="color:#94a3b8;">Check your email <strong style="color:#60a5fa;">${email}</strong> for the 6-digit OTP. Valid for 10 minutes.</span>`,
        timer: 4000, timerProgressBar: true, showConfirmButton: false,
        background: "#1e293b", color: "#f1f5f9",
      });
    } catch (err) {
      Swal.fire({ icon: "error", title: "Error", text: err.message || "Failed to send OTP.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  // ── Step 2: Verify OTP ──────────────────────────────────────────────────
  const handleVerifyOtp = (e) => {
    e.preventDefault();
    if (otp.length !== 6) {
      Swal.fire({ icon: "warning", title: "Invalid OTP", text: "Please enter the 6-digit OTP.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    setStep(STEPS.PASSWORD);
  };

  // ── Step 3: Reset Password ──────────────────────────────────────────────
  const handleResetPassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      Swal.fire({ icon: "warning", title: "Mismatch", text: "Passwords do not match.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }
    if (newPassword.length < 6) {
      Swal.fire({ icon: "warning", title: "Too Short", text: "Password must be at least 6 characters.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
      return;
    }

    setLoading(true);
    try {
      await resetPassword(email, otp, newPassword);
      setStep(STEPS.DONE);
      await Swal.fire({
        icon: "success", title: "Password Reset!",
        html: `<span style="color:#94a3b8;">Your password has been updated. You can now log in with your new password.</span>`,
        confirmButtonText: "Go to Login", confirmButtonColor: "#3b82f6",
        background: "#1e293b", color: "#f1f5f9",
      });
      router.push("/");
    } catch (err) {
      Swal.fire({ icon: "error", title: "Failed", text: err.message || "Could not reset password.", confirmButtonColor: "#3b82f6", background: "#1e293b", color: "#f1f5f9" });
    }
    setLoading(false);
  };

  const stepLabel = [
    { n: 1, label: "Email" },
    { n: 2, label: "OTP" },
    { n: 3, label: "Password" },
  ];

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 dark:bg-zinc-950 p-4 transition-colors">
      <div className="w-full max-w-md space-y-6 rounded-2xl border border-slate-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-8 shadow-xl">
        <div className="space-y-1 text-center">
          <div className="text-3xl mb-2">🔐</div>
          <h1 className="text-xl font-extrabold tracking-tight text-slate-900 dark:text-zinc-50">Forgot Password</h1>
          <p className="text-xs text-slate-400 dark:text-zinc-500">Reset your teacher account password</p>
        </div>

        <div className="flex items-center justify-center gap-2">
          {stepLabel.map(({ n, label }) => (
            <div key={n} className="flex items-center gap-2">
              <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold transition-colors ${
                step > n ? "bg-green-500 text-white" : step === n ? "bg-blue-600 text-white" : "bg-slate-200 dark:bg-zinc-700 text-slate-400"
              }`}>
                {step > n ? "✓" : n}
              </div>
              <span className={`text-xs font-medium ${step === n ? "text-blue-600 dark:text-blue-400" : "text-slate-400"}`}>{label}</span>
              {n < 3 && <div className={`w-8 h-0.5 ${step > n ? "bg-green-500" : "bg-slate-200 dark:bg-zinc-700"}`} />}
            </div>
          ))}
        </div>

        {step === STEPS.EMAIL && (
          <form onSubmit={handleSendOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Your Email Address</label>
              <div className="relative">
                <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="email" value={email} onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="teacher@email.com" required />
              </div>
            </div>
            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-lg text-sm transition-colors">
              {loading ? "Sending..." : "Send OTP"}
            </button>
          </form>
        )}

        {step === STEPS.OTP && (
          <form onSubmit={handleVerifyOtp} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">Enter 6-Digit OTP</label>
              <p className="text-xs text-slate-400 dark:text-zinc-500 mb-2">Sent to <strong className="text-slate-600 dark:text-zinc-300">{email}</strong></p>
              <div className="relative">
                <KeyRound size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input type="text" value={otp} onChange={(e) => setOtp(e.target.value.replace(/\D/g, "").slice(0, 6))}
                  className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-sm text-center tracking-widest font-bold text-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="— — — — — —" maxLength={6} required />
              </div>
            </div>
            <button type="submit" className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-lg text-sm transition-colors">Verify OTP</button>
            <button type="button" onClick={() => { setStep(STEPS.EMAIL); setOtp(""); }}
              className="w-full text-xs text-slate-400 hover:text-blue-500 transition-colors">
              ← Resend OTP / Change email
            </button>
          </form>
        )}

        {step === STEPS.PASSWORD && (
          <form onSubmit={handleResetPassword} className="space-y-4">
            {[
              { label: "New Password",     value: newPassword,     setter: setNewPassword,     show: showNew,     toggle: () => setShowNew(!showNew)         },
              { label: "Confirm Password", value: confirmPassword, setter: setConfirmPassword, show: showConfirm, toggle: () => setShowConfirm(!showConfirm) },
            ].map(({ label, value, setter, show, toggle }) => (
              <div key={label}>
                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-400 mb-1">{label}</label>
                <div className="relative">
                  <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input type={show ? "text" : "password"} value={value} onChange={(e) => setter(e.target.value)}
                    className="w-full pl-9 pr-10 py-2 rounded-lg border border-slate-200 dark:border-zinc-800 bg-transparent text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="••••••••" required />
                  <button type="button" onClick={toggle} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                    {show ? <EyeOff size={15} /> : <Eye size={15} />}
                  </button>
                </div>
              </div>
            ))}
            <button type="submit" disabled={loading}
              className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-lg text-sm transition-colors">
              {loading ? "Resetting..." : "Reset Password"}
            </button>
          </form>
        )}

        <div className="text-center">
          <button onClick={() => router.push("/")} className="text-xs text-slate-400 hover:text-blue-500 transition-colors flex items-center gap-1 mx-auto">
            <ArrowLeft size={12} /> Back to Login
          </button>
        </div>
      </div>
    </div>
  );
}
