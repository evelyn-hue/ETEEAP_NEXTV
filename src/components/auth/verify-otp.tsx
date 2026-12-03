"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Fetch_to from "@/utilities/Fetch_to";
import { useAuth } from "@/context/AuthContext";

export default function VerifyOtpForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const email = searchParams.get("email") || "";
  const { refreshAuth } = useAuth();
  const [otp, setOtp] = useState(["", "", "", "", "", ""]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [resendTimer, setResendTimer] = useState(0);
  const inputsRef = useRef<(HTMLInputElement | null)[]>([]);

  useEffect(() => { if (!email) router.push("/auth/signin"); }, [email, router]);
  useEffect(() => {
    if (resendTimer > 0) { const t = setInterval(() => setResendTimer((p) => p - 1), 1000); return () => clearInterval(t); }
  }, [resendTimer]);

  const handleChange = (i: number, v: string) => {
    const digits = v.replace(/\D/g, "");
    if (!digits && v !== "") return;
    if (digits.length > 1) {
      const next = [...otp];
      for (let offset = 0; offset < digits.length && i + offset < 6; offset++) {
        next[i + offset] = digits[offset];
      }
      setOtp(next);
      const nextFocus = Math.min(i + digits.length, 5);
      inputsRef.current[nextFocus]?.focus();
      return;
    }
    const n = [...otp]; n[i] = digits; setOtp(n);
    if (digits && i < 5) inputsRef.current[i + 1]?.focus();
  };
  const handlePaste = (i: number, e: React.ClipboardEvent) => {
    const pasted = e.clipboardData.getData("text").replace(/\D/g, "");
    if (!pasted) return;
    e.preventDefault();
    const next = [...otp];
    for (let offset = 0; offset < pasted.length && i + offset < 6; offset++) {
      next[i + offset] = pasted[offset];
    }
    setOtp(next);
    const focusIdx = Math.min(i + pasted.length - 1, 5);
    inputsRef.current[focusIdx]?.focus();
  };
  const handleKeyDown = (i: number, e: React.KeyboardEvent) => {
    if (e.key === "Backspace" && !otp[i] && i > 0) inputsRef.current[i - 1]?.focus();
    if (e.key === "ArrowLeft" && i > 0) inputsRef.current[i - 1]?.focus();
    if (e.key === "ArrowRight" && i < 5) inputsRef.current[i + 1]?.focus();
  };
  const handleSubmit = async () => {
    const code = otp.join("");
    if (code.length !== 6) { setError("Enter the complete 6-digit code"); return; }
    setLoading(true); setError("");
    try {
      const response = await Fetch_to("/services/supabase/auth/verify-otp", { email, otp: code });
      if (response.success) {
        if (response.data?.token && typeof window !== "undefined") localStorage.setItem("authToken", response.data.token);
        await refreshAuth();
        router.push("/");
      } else setError(response.message || "Invalid code");
    } catch { setError("Something went wrong"); }
    finally { setLoading(false); }
  };
  const handleResend = async () => {
    if (resendTimer > 0) return; setError("");
    try { await Fetch_to("/services/supabase/auth/send-otp", { email }); setResendTimer(60); }
    catch { setError("Failed to resend"); }
  };

  return (
    <section className="relative min-h-screen bg-[url('/lccbBG.jpg')] bg-cover bg-center flex items-center justify-center py-10 overflow-hidden">
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative w-full max-w-md mx-4">
        <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden">
          <div className="h-1.5 bg-blue-600" />
          <div className="p-8 sm:p-10">
            <div className="text-center mb-6">
              <h1 className="text-2xl font-bold text-primary mb-2">Verify Your Email</h1>
              <p className="text-muted text-sm">We sent a 6-digit code to <span className="font-semibold">{email}</span></p>
            </div>
            <div className="flex gap-1.5 sm:gap-2 justify-center mb-6" role="group" aria-label="6-digit verification code">
              {otp.map((d, i) => (
                <input
                  key={i}
                  ref={(el) => { inputsRef.current[i] = el; }}
                  type="text"
                  inputMode="numeric"
                  autoComplete={i === 0 ? "one-time-code" : "off"}
                  aria-label={`Digit ${i + 1} of 6`}
                  value={d}
                  onChange={(e) => handleChange(i, e.target.value)}
                  onPaste={(e) => handlePaste(i, e)}
                  onKeyDown={(e) => handleKeyDown(i, e)}
                  className="w-10 h-12 sm:w-12 sm:h-14 text-center text-xl font-bold tabular-nums border border-slate-300 bg-white text-slate-900 rounded-xl focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                />
              ))}
            </div>
            {error ? <p role="alert" className="text-red-600 text-sm text-center mb-4 font-medium">{error}</p> : null}
            <button type="button" onClick={handleSubmit} disabled={loading}
              className="w-full min-h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-50">
              {loading ? "Verifying..." : "Verify"}
            </button>
            <p className="text-center text-sm text-slate-600 mt-4">
              Didn&apos;t receive the code?{" "}
              <button type="button" onClick={handleResend} disabled={resendTimer > 0}
                className="inline-flex min-h-11 items-center px-1 text-blue-600 font-semibold disabled:text-slate-500 tabular-nums">
                {resendTimer > 0 ? `Resend in ${resendTimer}s` : "Resend"}
              </button>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
