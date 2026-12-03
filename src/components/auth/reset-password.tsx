"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Fetch_to from "@/utilities/Fetch_to";
import { Lock, Eye, EyeOff } from "lucide-react";
import Link from "next/link";

export default function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => { if (!token) router.push("/auth/signin"); }, [token, router]);

  const validate = (pw: string) => {
    if (pw.length < 8) return "At least 8 characters";
    if (!/[A-Z]/.test(pw)) return "Need an uppercase letter";
    if (!/[a-z]/.test(pw)) return "Need a lowercase letter";
    if (!/[0-9]/.test(pw)) return "Need a number";
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(""); setSuccess("");
    const err = validate(password);
    if (err) { setError(err); return; }
    if (password !== confirmPassword) { setError("Passwords do not match"); return; }
    setLoading(true);
    try {
      const response = await Fetch_to("/services/supabase/auth/reset-password", { token, password });
      if (response.success) {
        setSuccess("Password reset. Redirecting...");
        setTimeout(() => router.push("/auth/signin"), 2000);
      } else {
        setError(response.message || "Failed");
      }
    } catch { setError("Something went wrong"); }
    finally { setLoading(false); }
  };

  return (
    <section className="relative min-h-screen bg-[url('/lccbBG.jpg')] bg-cover bg-center flex items-center justify-center py-10 overflow-hidden">
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative w-full max-w-md mx-4">
        <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden">
          <div className="h-1.5 bg-blue-600" />
          <div className="p-8 sm:p-10">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-primary mb-2">Reset Password</h1>
              <p className="text-muted text-sm">Enter your new password</p>
            </div>
            {success ? (
              <p role="status" className="text-green-700 text-center font-medium">{success}</p>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label htmlFor="reset-password" className="block text-sm font-medium text-foreground mb-1.5">New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted w-4 h-4" aria-hidden="true" />
                    <input
                      id="reset-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="New password"
                      className="w-full min-h-11 pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((prev) => !prev)}
                      aria-label={showPassword ? "Hide password" : "Show password"}
                      aria-pressed={showPassword}
                      className="icon-hit-target absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted hover:text-foreground transition rounded-lg"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                    </button>
                  </div>
                </div>
                <div>
                  <label htmlFor="reset-confirm-password" className="block text-sm font-medium text-foreground mb-1.5">Confirm New Password</label>
                  <div className="relative">
                    <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted w-4 h-4" aria-hidden="true" />
                    <input
                      id="reset-confirm-password"
                      type={showPassword ? "text" : "password"}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Confirm new password"
                      className="w-full min-h-11 pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                    />
                  </div>
                </div>
                {error ? (
                  <p role="alert" className="text-red-600 text-sm font-medium bg-red-50 border border-red-200 rounded-lg px-3 py-2">{error}</p>
                ) : null}
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-50"
                >
                  {loading ? "Resetting..." : "Reset Password"}
                </button>
              </form>
            )}
            <div className="text-center mt-4">
              <Link href="/auth/signin" className="inline-flex min-h-11 items-center text-sm text-slate-600 hover:text-blue-600 font-medium">Back to Sign In</Link>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
