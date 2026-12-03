"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { GoogleLogin } from "@react-oauth/google";
import { Fetch_to } from "@/utilities";
import apiLink from "@/config/api_link.json";
import imgSrc from "@/config/img_src.json";
import { useAuth } from "@/context/AuthContext";
import ToastBanner from "@/components/shared/Toast";
import Modal from "@/components/shared/Modal";
import { INDUSTRY_OPTIONS, SEX_OPTIONS, USER_TYPE_OPTIONS } from "@/lib/industries";

export default function SignIn() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const reduced = useReducedMotion();
  const [formData, setFormData] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [toastOpen, setToastOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);
  const [onboardingData, setOnboardingData] = useState<{
    userType: "applicant" | "alumni";
    isBusinessOwner: "Yes" | "No";
    industry: string;
    companyName: string;
    sex: string;
  }>({ userType: "applicant", isBusinessOwner: "No", industry: "", companyName: "", sex: "" });
  const [onboardingError, setOnboardingError] = useState("");
  const [savingOnboarding, setSavingOnboarding] = useState(false);

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    if (!credentialResponse.credential) return;
    setLoading(true);
    setErrorMessage("");
    try {
      const response = await Fetch_to("/services/supabase/auth/google-auth", {
        credential: credentialResponse.credential,
      });
      if (response.success && typeof window !== "undefined" && response.data?.token) {
        localStorage.setItem("authToken", response.data.token);
        await refreshAuth();
        if (response.data?.isNewUser) {
          setOnboardingOpen(true);
          return;
        }
        router.push("/");
      } else {
        setErrorMessage(response.message || "Google sign in failed");
      }
    } catch {
      setErrorMessage("Google sign in failed");
    } finally {
      setLoading(false);
    }
  };

  const handleOnboardingSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (
      onboardingData.userType === "applicant" &&
      (!onboardingData.industry || !onboardingData.companyName.trim() || !onboardingData.sex)
    ) {
      setOnboardingError("Please complete Industry, Company Name, and Sex to continue.");
      return;
    }
    setSavingOnboarding(true);
    setOnboardingError("");
    try {
      const res = await Fetch_to("/services/supabase/auth/complete-onboarding", {
        user_type: onboardingData.userType,
        is_business_owner: onboardingData.isBusinessOwner,
        industry: onboardingData.industry,
        company_name: onboardingData.companyName.trim(),
        sex: onboardingData.sex,
      });
      if (!res.success) {
        setOnboardingError(res.message || "Failed to save your details.");
        return;
      }
      await refreshAuth();
      setOnboardingOpen(false);
      router.push(onboardingData.userType === "alumni" ? "/alumni/alumniform" : "/");
    } finally {
      setSavingOnboarding(false);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMessage("");
    setLoading(true);
    if (!formData.email || !formData.password) {
      setErrorMessage("Please enter your email and password.");
      setLoading(false);
      return;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      setErrorMessage("Please enter a valid email address.");
      setLoading(false);
      return;
    }
    const response = await Fetch_to(apiLink.auth.signin, {
      password: formData.password,
      email: formData.email,
    });
    if (response.success) {
      const responseData = (response.data as { token?: string; user?: { role?: string }; require_otp?: boolean; email?: string }) || {};
      if (responseData.token && typeof window !== "undefined") {
        const storage = rememberMe ? localStorage : sessionStorage;
        storage.setItem("authToken", responseData.token);
      }
      await refreshAuth();
      const params = new URLSearchParams(window.location.search);
      const nextParam = params.get("next");
      const isAdmin = responseData.user?.role === "admin" || formData.email.toLowerCase() === "admin@admin.com";
      const nextPath = nextParam || (isAdmin ? "/admin" : "/");
      setSuccessMessage("Sign in successful!");
      setToastOpen(true);
      setTimeout(() => {
        setToastOpen(false);
        router.push(nextPath);
      }, 1400);
    } else {
      if ((response.data as { require_otp?: boolean })?.require_otp) {
        router.push(`/auth/verify-otp?email=${encodeURIComponent(formData.email)}`);
        return;
      }
      setErrorMessage(response.message || "Sign in failed. Please try again.");
    }
    setLoading(false);
  };

  const fadeUp = reduced ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 } };

  return (
    <section className="relative min-h-screen bg-[url('/lccbBG.jpg')] bg-cover bg-center flex items-center justify-center pt-20 pb-10 overflow-hidden">
      <div className="absolute inset-0 bg-black/40" />
      <motion.div
        initial={reduced ? {} : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: [0.25, 0.1, 0.25, 1] }}
        className="relative w-full max-w-md mx-4"
      >
        <div className="bg-white/80 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden">
          <div className="h-1.5 bg-blue-600" />
          <div className="p-8 sm:p-10">
            <motion.div {...fadeUp} transition={{ delay: 0.1 }} className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-blue-600 mb-4 overflow-hidden p-2">
                <Image src={imgSrc.eteeapLogo} alt="ETEEAP" width={40} height={40} className="object-contain" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-primary">
                Welcome Back
              </h1>
              <p className="text-muted mt-1.5 text-sm">
                Continue your journey with LCCB ETEEAP
              </p>
            </motion.div>

            <form onSubmit={handleSubmit} className="space-y-5">
              <motion.div {...fadeUp} transition={{ delay: 0.15 }}>
                <label htmlFor="email" className="block text-sm font-medium text-foreground mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted w-4 h-4" />
                  <input
                    id="email"
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="you@example.com"
                    className="w-full min-h-11 pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                  />
                </div>
              </motion.div>

              <motion.div {...fadeUp} transition={{ delay: 0.2 }}>
                <label htmlFor="password" className="block text-sm font-medium text-foreground mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted w-4 h-4" />
                  <input
                    id="password"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    value={formData.password}
                    onChange={handleChange}
                    placeholder="••••••••"
                    className="w-full min-h-11 pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="icon-hit-target absolute right-2 top-1/2 -translate-y-1/2 p-1.5 text-muted hover:text-foreground transition rounded-lg"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                  </button>
                </div>
              </motion.div>

              <motion.div {...fadeUp} transition={{ delay: 0.25 }} className="flex items-center justify-between text-sm">
                <label className="inline-flex min-h-11 items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600/40"
                  />
                  <span className="text-slate-700">Remember me</span>
                </label>
                <Link href="/auth/forgot-password" className="inline-flex min-h-11 items-center text-blue-600 hover:text-blue-700 font-medium transition">
                  Forgot password?
                </Link>
              </motion.div>

              <AnimatePresence mode="wait">
                {errorMessage && (
                  <motion.p
                    key="error"
                    initial={reduced ? {} : { opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="text-sm font-medium text-red-500 bg-red-50 border border-red-100 rounded-lg px-3 py-2"
                    role="alert"
                  >
                    {errorMessage}
                  </motion.p>
                )}
                {successMessage && (
                  <motion.div
                    key="success"
                    initial={reduced ? {} : { opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-sm font-medium text-green-700 bg-green-50 border border-green-200 rounded-lg px-3 py-2"
                    role="status"
                  >
                    {successMessage}
                  </motion.div>
                )}
              </AnimatePresence>

              <motion.div {...fadeUp} transition={{ delay: 0.3 }}>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full min-h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {loading ? (
                    <span className="inline-flex items-center gap-2">
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                      </svg>
                      Signing In...
                    </span>
                  ) : (
                    "Sign In"
                  )}
                </button>
              </motion.div>
            </form>

            <motion.div {...fadeUp} transition={{ delay: 0.35 }} className="relative my-6">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200" />
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-wider">
                <span className="px-3 bg-surface-warm text-muted">Or continue with</span>
              </div>
            </motion.div>

            <motion.div {...fadeUp} transition={{ delay: 0.4 }} className="flex justify-center">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={() => setErrorMessage("Google sign in failed")}
                theme="outline"
                size="large"
                text="continue_with"
                shape="rectangular"
              />
            </motion.div>

            <motion.p {...fadeUp} transition={{ delay: 0.45 }} className="text-center text-sm text-muted mt-6">
              Don&apos;t have an account?{" "}
              <Link href="/auth/signup" className="text-blue-600 hover:text-blue-700 font-semibold transition">
                Sign Up
              </Link>
            </motion.p>
          </div>
        </div>
      </motion.div>

      <ToastBanner
        toast={toastOpen ? { title: "Welcome back!", message: successMessage, type: "success" } : null}
        position="top-right"
        onDismiss={() => setToastOpen(false)}
      />

      <Modal
        open={onboardingOpen}
        onClose={() => {}}
        size="md"
        labelledBy="signin-google-onboarding-title"
      >
        <form onSubmit={handleOnboardingSubmit} className="p-6">
          <h3 id="signin-google-onboarding-title" className="text-xl font-bold text-slate-900 mb-1">
            Complete Your Registration
          </h3>
          <p className="text-sm text-slate-600 mb-5">
            Choose whether you are registering as an Applicant or Alumni.
          </p>

          <div className="mb-4 grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Account Type">
            {USER_TYPE_OPTIONS.map((option) => {
              const selected = onboardingData.userType === option.value;
              return (
                <button
                  key={option.value}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => setOnboardingData((p) => ({ ...p, userType: option.value }))}
                  className={`min-h-11 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                    selected
                      ? "border-blue-600 bg-blue-50 text-blue-700 ring-2 ring-blue-600/20"
                      : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {option.label}
                </button>
              );
            })}
          </div>

          {onboardingData.userType === "applicant" && (
            <>
              <div className="mb-4">
                <label htmlFor="signin-google-sex" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Sex
                </label>
                <select
                  id="signin-google-sex"
                  value={onboardingData.sex}
                  onChange={(e) => setOnboardingData((p) => ({ ...p, sex: e.target.value }))}
                  className="w-full min-h-11 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none"
                  required
                >
                  <option value="">Select sex</option>
                  {SEX_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="mb-4">
                <label htmlFor="signin-google-isBusinessOwner" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Are you a Business Owner?
                </label>
                <select
                  id="signin-google-isBusinessOwner"
                  value={onboardingData.isBusinessOwner}
                  onChange={(e) =>
                    setOnboardingData((p) => ({
                      ...p,
                      isBusinessOwner: e.target.value === "Yes" ? "Yes" : "No",
                    }))
                  }
                  className="w-full min-h-11 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>

              <div className="mb-4">
                <label htmlFor="signin-google-industry" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Industry
                </label>
                <select
                  id="signin-google-industry"
                  value={onboardingData.industry}
                  onChange={(e) => setOnboardingData((p) => ({ ...p, industry: e.target.value }))}
                  className="w-full min-h-11 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none"
                  required
                >
                  <option value="">Select industry</option>
                  {INDUSTRY_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>{opt}</option>
                  ))}
                </select>
              </div>

              <div className="mb-4">
                <label htmlFor="signin-google-company" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Company Name
                </label>
                <input
                  id="signin-google-company"
                  type="text"
                  placeholder="Company Name (or N/A)"
                  value={onboardingData.companyName}
                  onChange={(e) => setOnboardingData((p) => ({ ...p, companyName: e.target.value }))}
                  className="w-full min-h-11 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none"
                  required
                />
              </div>
            </>
          )}

          {onboardingError && (
            <p role="alert" className="text-red-600 text-xs font-medium mb-4">
              {onboardingError}
            </p>
          )}

          <button
            type="submit"
            disabled={savingOnboarding}
            className="w-full min-h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-50"
          >
            {savingOnboarding
              ? "Saving..."
              : onboardingData.userType === "alumni"
                ? "Continue to Alumni Profile"
                : "Continue to Homepage"}
          </button>
        </form>
      </Modal>
    </section>
  );
} 
