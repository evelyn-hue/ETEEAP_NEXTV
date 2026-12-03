"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { FaUser, FaEnvelope, FaLock, FaEye, FaEyeSlash } from "react-icons/fa";
import { GoogleLogin } from "@react-oauth/google";
import Link from "next/link";
import Image from "next/image";
import { Fetch_to } from "@/utilities";
import apiLink from "@/config/api_link.json";
import imgSrc from "@/config/img_src.json";
import { useAuth } from "@/context/AuthContext";
import Modal from "@/components/shared/Modal";
import ToastBanner, { type ToastState } from "@/components/shared/Toast";
import { INDUSTRY_OPTIONS, SEX_OPTIONS, USER_TYPE_OPTIONS } from "@/lib/industries";

type FormState = {
  userType: "applicant" | "alumni" | "";
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  sex: string;
  civilStatus: string;
  isBusinessOwner: "Yes" | "No";
  industry: string;
  companyName: string;
  password: string;
  c_password: string;
};

type InputProps = {
  id: string;
  label: string;
  icon: ReactNode;
  placeholder?: string;
  type?: string;
  autoComplete?: string;
  inputMode?: "text" | "email" | "tel" | "numeric";
  value: string;
  onChange: (value: string) => void;
  error?: string;
};

function Input({
  id,
  label,
  icon,
  placeholder,
  type = "text",
  autoComplete,
  inputMode,
  value,
  onChange,
  error,
}: InputProps) {
  return (
    <div className="mb-4">
      <label htmlFor={id} className="block text-sm font-medium text-slate-800 mb-1.5">
        {label}
      </label>
      <div className="relative">
        <span aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-500">
          {icon}
        </span>
        <input
          id={id}
          type={type}
          autoComplete={autoComplete}
          inputMode={inputMode}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="w-full min-h-11 pl-10 pr-4 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
        />
      </div>
      {error && (
        <p role="alert" className="text-red-600 text-xs font-medium mt-1">
          {error}
        </p>
      )}
    </div>
  );
}

export default function SignUp() {
  const router = useRouter();
  const { refreshAuth } = useAuth();
  const [form, setForm] = useState<FormState>({
    userType: "",
    firstName: "",
    lastName: "",
    email: "",
    phone: "",
    sex: "",
    civilStatus: "Single",
    isBusinessOwner: "No",
    industry: "",
    companyName: "",
    password: "",
    c_password: "",
  });
  const [errors, setErrors] = useState<Partial<Record<keyof FormState, string>>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [modalType, setModalType] = useState<"terms" | "privacy" | null>(null);
  const [googleOnboardingOpen, setGoogleOnboardingOpen] = useState(false);
  const [googleOnboarding, setGoogleOnboarding] = useState({
    isBusinessOwner: "No" as "Yes" | "No",
    industry: "",
    companyName: "",
    sex: "",
  });
  const [googleOnboardingError, setGoogleOnboardingError] = useState("");
  const [savingOnboarding, setSavingOnboarding] = useState(false);
  const [toast, setToast] = useState<ToastState | null>(null);
  const reduced = useReducedMotion();
  const fadeUp = reduced ? {} : { initial: { opacity: 0, y: 10 }, animate: { opacity: 1, y: 0 } };

  const handleChange = (field: keyof FormState, value: string) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const validateForm = () => {
    const validationErrors: Partial<Record<keyof FormState, string>> = {};

    if (!form.userType) {
      validationErrors.userType = "Please choose Applicant or Alumni first";
    }

    if (!form.firstName.trim()) {
      validationErrors.firstName = "First name is required";
    }

    if (!form.lastName.trim()) {
      validationErrors.lastName = "Last name is required";
    }

    if (form.password !== form.c_password) {
      validationErrors.password = "Password not match";
    }

    if (!form.email.trim()) {
      validationErrors.email = "Email is required";
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      validationErrors.email = "Enter a valid email address";
    }

    if (!/^\d{11}$/.test(form.phone)) {
      validationErrors.phone = "Phone must be 11 digits";
    }

    if (!form.sex) {
      validationErrors.sex = "Sex is required";
    }

    if (!form.industry) {
      validationErrors.industry = "Industry is required";
    }

    if (!form.companyName.trim()) {
      validationErrors.companyName = "Company name is required (enter N/A if not applicable)";
    }

    if (!form.password) {
      validationErrors.password = "Password is required";
    } else if (form.password.length < 8) {
      validationErrors.password = "Password must be at least 8 characters";
    } else if (!/[A-Z]/.test(form.password)) {
      validationErrors.password = "Password must include at least one uppercase letter";
    } else if (!/[a-z]/.test(form.password)) {
      validationErrors.password = "Password must include at least one lowercase letter";
    } else if (!/[0-9]/.test(form.password)) {
      validationErrors.password = "Password must include at least one number";
    }

    setErrors(validationErrors);
    return Object.keys(validationErrors).length === 0;
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!validateForm()) return;
    setSubmitting(true);
    try {
      await submitForm();
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse: { credential?: string }) => {
    if (!credentialResponse.credential) return;
    if (!form.userType) {
      setToast({ message: "Please select Applicant or Alumni first.", type: "error" });
      return;
    }

    try {
      const response = await Fetch_to("/services/supabase/auth/google-auth", {
        credential: credentialResponse.credential,
        user_type: form.userType,
      });

      if (response.success && typeof window !== "undefined" && response.data?.token) {
        localStorage.setItem("authToken", response.data.token);
        await refreshAuth();

        const effectiveType = response.data?.user_type || form.userType;
        if (effectiveType === "alumni") {
          router.push("/alumni/alumniform");
          return;
        }
        if (response.data?.needsOnboarding) {
          setGoogleOnboardingOpen(true);
          return;
        }
        router.push("/");
      } else {
        setToast({ message: response.message || "Google sign in failed", type: "error" });
      }
    } catch {
      setToast({ message: "Google sign in failed", type: "error" });
    }
  };

  const handleGoogleOnboardingSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!googleOnboarding.industry || !googleOnboarding.companyName.trim() || !googleOnboarding.sex) {
      setGoogleOnboardingError("Please complete Industry, Company Name, and Sex to continue.");
      return;
    }
    setSavingOnboarding(true);
    setGoogleOnboardingError("");
    try {
      const res = await Fetch_to("/services/supabase/auth/complete-onboarding", {
        user_type: "applicant",
        is_business_owner: googleOnboarding.isBusinessOwner,
        industry: googleOnboarding.industry,
        company_name: googleOnboarding.companyName.trim(),
        sex: googleOnboarding.sex,
      });
      if (!res.success) {
        setGoogleOnboardingError(res.message || "Failed to save your details.");
        return;
      }
      await refreshAuth();
      setGoogleOnboardingOpen(false);
      router.push("/");
    } finally {
      setSavingOnboarding(false);
    }
  };

  const submitForm = async () => {
    const fullName = `${form.firstName.trim()} ${form.lastName.trim()}`;
    const response = await Fetch_to(apiLink.auth.signup, {
      user_type: form.userType,
      fullName: fullName,
      password: form.password,
      civil_status: form.civilStatus,
      sex: form.sex,
      is_business_owner: form.isBusinessOwner,
      industry: form.industry,
      company_name: form.companyName.trim(),
      phone: form.phone,
      email: form.email,
    });

    if (response.success) {
      if (response.data?.require_otp) {
        const signupEmail = response.data?.email || form.email;
        router.push(`/auth/verify-otp?email=${encodeURIComponent(signupEmail)}`);
        return;
      }

      if (response.data?.token && typeof window !== "undefined") {
        localStorage.setItem("authToken", response.data.token);
      }
      await refreshAuth();
      router.push(form.userType === "alumni" ? "/alumni/alumniform" : "/");
    } else {
      setToast({ message: response.message || "Registration failed. Please try again.", type: "error" });
    }
  };

  return (
    <section className="relative min-h-screen bg-[url('/lccbBG.jpg')] bg-cover bg-center flex items-center justify-center pt-20 pb-10 overflow-hidden">
      <div className="absolute inset-0 bg-black/40" />
      <motion.div
        initial={reduced ? {} : { opacity: 0, y: 24 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="relative w-full max-w-lg mx-4"
      >
        <div className="bg-white/85 backdrop-blur-xl rounded-2xl shadow-2xl overflow-hidden">
          <div className="h-1.5 bg-blue-600" />
          <div className="p-8 sm:p-10">
            <motion.div {...fadeUp} transition={{ delay: 0.1 }} className="text-center mb-8">
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-blue-600 mb-4 overflow-hidden p-2">
                <Image src={imgSrc.eteeapLogo} alt="ETEEAP" width={40} height={40} className="object-contain" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-display font-bold text-primary tracking-[-0.02em]">
                Create Account
              </h1>
              <p className="text-slate-600 mt-1.5 text-sm">
                Join the LCCB ETEEAP community
              </p>
            </motion.div>

            <form onSubmit={handleSubmit}>
              <div className="mb-5">
                <span className="block text-sm font-medium text-slate-800 mb-1.5">
                  Account Type
                </span>
                <div className="grid grid-cols-2 gap-2.5" role="radiogroup" aria-label="Account Type">
                  {USER_TYPE_OPTIONS.map((option) => {
                    const selected = form.userType === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => handleChange("userType", option.value)}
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
                {errors.userType && (
                  <p role="alert" className="text-red-600 text-xs font-medium mt-1.5">
                    {errors.userType}
                  </p>
                )}
              </div>

              <Input
                id="signup-firstName"
                label="First Name"
                icon={<FaUser />}
                placeholder="First Name"
                autoComplete="given-name"
                value={form.firstName}
                onChange={(v) => handleChange("firstName", v)}
                error={errors.firstName}
              />

              <Input
                id="signup-lastName"
                label="Last Name"
                icon={<FaUser />}
                placeholder="Last Name"
                autoComplete="family-name"
                value={form.lastName}
                onChange={(v) => handleChange("lastName", v)}
                error={errors.lastName}
              />

              <Input
                id="signup-email"
                label="Email Address"
                type="email"
                autoComplete="email"
                inputMode="email"
                icon={<FaEnvelope />}
                placeholder="you@example.com"
                value={form.email}
                onChange={(v) => handleChange("email", v)}
                error={errors.email}
              />

              <Input
                id="signup-phone"
                label="Phone Number"
                type="tel"
                autoComplete="tel"
                inputMode="numeric"
                icon={<FaUser />}
                placeholder="Phone (11 digits)"
                value={form.phone}
                onChange={(v) =>
                  handleChange("phone", v.replace(/\D/g, "").slice(0, 11))
                }
                error={errors.phone}
              />

              <div className="mb-4">
                <label htmlFor="signup-civilStatus" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Civil Status
                </label>
                <select
                  id="signup-civilStatus"
                  value={form.civilStatus}
                  onChange={(e) => handleChange("civilStatus", e.target.value)}
                  className="w-full min-h-11 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                >
                  <option>Single</option>
                  <option>Married</option>
                  <option>Widowed</option>
                  <option>Divorced</option>
                </select>
              </div>

              <div className="mb-4">
                <label htmlFor="signup-sex" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Sex
                </label>
                <select
                  id="signup-sex"
                  value={form.sex}
                  onChange={(e) => handleChange("sex", e.target.value)}
                  className="w-full min-h-11 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                >
                  <option value="">Select sex</option>
                  {SEX_OPTIONS.map((sexOption) => (
                    <option key={sexOption} value={sexOption}>
                      {sexOption}
                    </option>
                  ))}
                </select>
                {errors.sex && (
                  <p role="alert" className="text-red-600 text-xs font-medium mt-1">
                    {errors.sex}
                  </p>
                )}
              </div>

              <div className="mb-4">
                <label htmlFor="signup-isBusinessOwner" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Are you a Business Owner?
                </label>
                <select
                  id="signup-isBusinessOwner"
                  value={form.isBusinessOwner}
                  onChange={(e) => handleChange("isBusinessOwner", e.target.value)}
                  className="w-full min-h-11 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                >
                  <option value="No">No</option>
                  <option value="Yes">Yes</option>
                </select>
              </div>

              <div className="mb-4">
                <label htmlFor="signup-industry" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Industry
                </label>
                <select
                  id="signup-industry"
                  value={form.industry}
                  onChange={(e) => handleChange("industry", e.target.value)}
                  className="w-full min-h-11 px-3 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                >
                  <option value="">Select industry</option>
                  {INDUSTRY_OPTIONS.map((industryOption) => (
                    <option key={industryOption} value={industryOption}>
                      {industryOption}
                    </option>
                  ))}
                </select>
                {errors.industry && (
                  <p role="alert" className="text-red-600 text-xs font-medium mt-1">
                    {errors.industry}
                  </p>
                )}
              </div>

              <Input
                id="signup-companyName"
                label={form.isBusinessOwner === "Yes" ? "Business Name" : "Company / Business Name"}
                icon={<FaUser />}
                placeholder={form.isBusinessOwner === "Yes" ? "Business Name" : "Company / Business Name (or N/A)"}
                autoComplete="organization"
                value={form.companyName}
                onChange={(v) => handleChange("companyName", v)}
                error={errors.companyName}
              />

              <div className="mb-4">
                <label htmlFor="signup-password" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <FaLock aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-500" />
                  <input
                    id="signup-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Password"
                    value={form.password}
                    onChange={(e) => handleChange("password", e.target.value)}
                    className="w-full min-h-11 pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="icon-hit-target absolute top-1/2 -translate-y-1/2 right-2 p-1.5 text-slate-500 hover:text-slate-900 rounded-lg transition"
                  >
                    {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                  </button>
                </div>
                {errors.password && (
                  <p role="alert" className="text-red-600 text-xs font-medium mt-1">
                    {errors.password}
                  </p>
                )}
              </div>

              <div className="mb-4">
                <label htmlFor="signup-confirm-password" className="block text-sm font-medium text-slate-800 mb-1.5">
                  Confirm Password
                </label>
                <div className="relative">
                  <FaLock aria-hidden="true" className="absolute top-1/2 -translate-y-1/2 left-3.5 text-slate-500" />
                  <input
                    id="signup-confirm-password"
                    type={showPassword ? "text" : "password"}
                    autoComplete="new-password"
                    placeholder="Confirm Password"
                    value={form.c_password}
                    onChange={(e) => handleChange("c_password", e.target.value)}
                    className="w-full min-h-11 pl-10 pr-11 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 placeholder:text-slate-500 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none transition"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    aria-pressed={showPassword}
                    className="icon-hit-target absolute top-1/2 -translate-y-1/2 right-2 p-1.5 text-slate-500 hover:text-slate-900 rounded-lg transition"
                  >
                    {showPassword ? <FaEyeSlash aria-hidden="true" /> : <FaEye aria-hidden="true" />}
                  </button>
                </div>
                {errors.password && (
                  <p role="alert" className="text-red-600 text-xs font-medium mt-1">
                    {errors.password}
                  </p>
                )}
              </div>

              <div className="mb-4 text-sm text-slate-700">
                <div className="flex items-center gap-2 min-h-11">
                  <input
                    id="signup-agree"
                    type="checkbox"
                    checked={agreed}
                    onChange={() => setAgreed(!agreed)}
                    className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600/40 shrink-0"
                  />
                  <label htmlFor="signup-agree" className="cursor-pointer">
                    I agree to the{" "}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setModalType("terms");
                      }}
                      className="text-blue-700 hover:underline font-medium"
                    >
                      Terms
                    </button>{" "}
                    and{" "}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        setModalType("privacy");
                      }}
                      className="text-blue-700 hover:underline font-medium"
                    >
                      Privacy Policy
                    </button>
                  </label>
                </div>
              </div>

              <motion.div {...fadeUp} transition={{ delay: 0.3 }}>
                <button
                  type="submit"
                  disabled={!form.userType || !agreed || submitting}
                  className="w-full min-h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-50"
                >
                  {submitting ? "Creating Account..." : "Sign Up"}
                </button>
              </motion.div>

              <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-300"></div>
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-surface-warm text-slate-600">Or</span>
                </div>
              </div>

              <div className="flex justify-center">
                {form.userType ? (
                  <GoogleLogin
                    onSuccess={handleGoogleSuccess}
                    onError={() => setToast({ message: "Google sign in failed", type: "error" })}
                    theme="outline"
                    size="large"
                    text="signup_with"
                    shape="rectangular"
                  />
                ) : (
                  <p className="text-xs text-slate-600 text-center py-2 px-4 rounded-xl border border-dashed border-slate-300 bg-slate-50 w-full">
                    Select <span className="font-semibold text-slate-800">Applicant</span> or{" "}
                    <span className="font-semibold text-slate-800">Alumni</span> above to enable Google Sign-Up.
                  </p>
                )}
              </div>

              <motion.p {...fadeUp} transition={{ delay: 0.35 }} className="text-center text-sm text-slate-600 mt-6">
                Already have an account?{" "}
                <Link href="/auth/signin" className="text-blue-600 hover:text-blue-700 font-semibold transition">
                  Sign In
                </Link>
              </motion.p>
            </form>

            <Modal
              open={Boolean(modalType)}
              onClose={() => setModalType(null)}
              size="lg"
              labelledBy="signup-legal-modal-title"
            >
              <div className="p-6">
                <h3 id="signup-legal-modal-title" className="text-xl font-bold text-slate-900 mb-4">
                  {modalType === "terms" ? "Terms & Conditions" : "Privacy Policy"}
                </h3>
                <div className="text-sm text-slate-700 max-h-80 overflow-y-auto space-y-3 leading-relaxed max-w-prose">
                  {modalType === "terms" ? (
                    <>
                      <p className="font-semibold text-slate-900">1. Acceptance of Terms</p>
                      <p>
                        By accessing and using the LCCB ETEEAP Online Application and Alumni System, you agree to comply with these Terms and Conditions. If you do not agree, you must not use the system.
                      </p>

                      <p className="font-semibold text-slate-900">2. Purpose of the System</p>
                      <p>
                        This system is designed for the submission, processing, evaluation, and management of ETEEAP applications and alumni records of LCCB.
                      </p>

                      <p className="font-semibold text-slate-900">3. Eligibility</p>
                      <p>
                        Users must be legitimate applicants or alumni of LCCB. Providing false identity or unauthorized access is strictly prohibited.
                      </p>

                      <p className="font-semibold text-slate-900">4. User Responsibilities</p>
                      <p>
                        Users are responsible for ensuring that all information, documents, images, and files submitted are accurate, complete, and valid. You are also responsible for maintaining the confidentiality of your account.
                      </p>

                      <p className="font-semibold text-slate-900">5. Prohibited Actions</p>
                      <p>
                        Users must not submit false or misleading information, upload inappropriate or unauthorized content, attempt to hack, disrupt, or misuse the system, or create multiple accounts or impersonate others.
                      </p>

                      <p className="font-semibold text-slate-900">6. Account Management</p>
                      <p>
                        The LCCB ETEEAP Coordinator reserves the right to suspend or terminate accounts that violate these terms without prior notice.
                      </p>

                      <p className="font-semibold text-slate-900">7. Data Accuracy</p>
                      <p>
                        All submitted data including documents, images, and personal details are subject to verification by LCCB administrators.
                      </p>

                      <p className="font-semibold text-slate-900">8. System Modifications</p>
                      <p>
                        LCCB reserves the right to modify or update the system and its policies at any time.
                      </p>

                      <p className="font-semibold text-slate-900">9. Limitation of Liability</p>
                      <p>
                        The institution is not liable for any issues arising from incorrect information provided by users or unauthorized access due to user negligence.
                      </p>
                    </>
                  ) : (
                    <>
                      <p className="font-semibold text-slate-900">1. Introduction</p>
                      <p>
                        The LCCB ETEEAP Online Application and Alumni System is committed to protecting your personal data in compliance with the Data Privacy Act of 2012 (RA 10173).
                      </p>

                      <p className="font-semibold text-slate-900">2. Information We Collect</p>
                      <p>
                        We collect full name, email address (including Google login email), phone number, civil status, uploaded documents (files, credentials, requirements), and profile images or identification photos.
                      </p>

                      <p className="font-semibold text-slate-900">3. How We Collect Data</p>
                      <p>
                        Data is collected during registration, application submission, document uploads, and through Google OAuth authentication.
                      </p>

                      <p className="font-semibold text-slate-900">4. Purpose of Data Collection</p>
                      <p>
                        Your information is used for processing ETEEAP applications, alumni record management, identity verification, communication with applicants, and system authentication via Google login.
                      </p>

                      <p className="font-semibold text-slate-900">5. Data Storage and Protection</p>
                      <p>
                        All personal data is securely stored and accessible only to authorized LCCB ETEEAP coordinators and system administrators.
                      </p>

                      <p className="font-semibold text-slate-900">6. Data Sharing</p>
                      <p>
                        Your data is NOT sold or shared with third parties. Information may only be accessed by authorized LCCB personnel for academic and administrative purposes.
                      </p>

                      <p className="font-semibold text-slate-900">7. Google Authentication</p>
                      <p>
                        If you sign in using Google, we only receive basic account information such as your name and email address for authentication purposes.
                      </p>

                      <p className="font-semibold text-slate-900">8. Data Retention</p>
                      <p>
                        Your data will be retained as long as necessary for academic, administrative, and alumni record purposes unless deletion is requested or required by law.
                      </p>

                      <p className="font-semibold text-slate-900">9. Your Rights</p>
                      <p>
                        You have the right to access your personal data, request correction of inaccurate data, and request deletion of your account (subject to institutional policies).
                      </p>

                      <p className="font-semibold text-slate-900">10. Security Measures</p>
                      <p>
                        We implement security measures to protect against unauthorized access, alteration, or disclosure of your data.
                      </p>

                      <p className="font-semibold text-slate-900">11. Policy Updates</p>
                      <p>
                        This Privacy Policy may be updated periodically. Continued use of the system means you accept any changes.
                      </p>

                      <p className="font-semibold text-slate-900">12. Contact Information</p>
                      <p>
                        For concerns regarding your data privacy, please contact the LCCB ETEEAP Coordinator or system administrator.
                      </p>
                    </>
                  )}
                </div>

                <div className="mt-6 flex justify-end">
                  <button
                    type="button"
                    onClick={() => setModalType(null)}
                    className="min-h-11 px-5 py-2 bg-blue-600 text-white rounded-xl font-semibold hover:bg-blue-700 transition-colors"
                  >
                    Close
                  </button>
                </div>
              </div>
            </Modal>

            <Modal
              open={googleOnboardingOpen}
              onClose={() => {}}
              size="md"
              labelledBy="google-onboarding-title"
            >
              <form onSubmit={handleGoogleOnboardingSubmit} className="p-6">
                <h3 id="google-onboarding-title" className="text-xl font-bold text-slate-900 mb-1">
                  Complete Your Applicant Profile
                </h3>
                <p className="text-sm text-slate-600 mb-5">
                  Please provide your Industry, Company Name, and Sex before continuing.
                </p>

                <div className="mb-4">
                  <label htmlFor="google-sex" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Sex
                  </label>
                  <select
                    id="google-sex"
                    value={googleOnboarding.sex}
                    onChange={(e) => setGoogleOnboarding((p) => ({ ...p, sex: e.target.value }))}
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
                  <label htmlFor="google-isBusinessOwner" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Are you a Business Owner?
                  </label>
                  <select
                    id="google-isBusinessOwner"
                    value={googleOnboarding.isBusinessOwner}
                    onChange={(e) =>
                      setGoogleOnboarding((p) => ({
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
                  <label htmlFor="google-industry" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Industry
                  </label>
                  <select
                    id="google-industry"
                    value={googleOnboarding.industry}
                    onChange={(e) => setGoogleOnboarding((p) => ({ ...p, industry: e.target.value }))}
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
                  <label htmlFor="google-company" className="block text-sm font-medium text-slate-800 mb-1.5">
                    Company Name
                  </label>
                  <input
                    id="google-company"
                    type="text"
                    placeholder="Company Name (or N/A)"
                    value={googleOnboarding.companyName}
                    onChange={(e) => setGoogleOnboarding((p) => ({ ...p, companyName: e.target.value }))}
                    className="w-full min-h-11 px-3.5 py-2.5 bg-white border border-slate-300 rounded-xl text-sm text-slate-900 focus:ring-2 focus:ring-blue-600/30 focus:border-blue-600 outline-none"
                    required
                  />
                </div>

                {googleOnboardingError && (
                  <p role="alert" className="text-red-600 text-xs font-medium mb-4">
                    {googleOnboardingError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={savingOnboarding}
                  className="w-full min-h-11 bg-blue-600 hover:bg-blue-700 text-white font-semibold py-2.5 rounded-xl transition disabled:opacity-50"
                >
                  {savingOnboarding ? "Saving..." : "Continue to Homepage"}
                </button>
              </form>
            </Modal>
          </div>
        </div>
      </motion.div>
      <ToastBanner toast={toast} position="top-right" onDismiss={() => setToast(null)} />
    </section>
  );
}
