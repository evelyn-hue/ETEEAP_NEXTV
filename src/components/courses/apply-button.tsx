"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";

type ApplyButtonProps = {
  href: string;
  programName: string;
  label?: string;
};

export default function ApplyButton({
  href,
  programName,
  label = "Apply Now",
}: ApplyButtonProps) {
  const router = useRouter();
  const { email, loading: authLoading, applicant_status, isLoggedIn, role } = useAuth();
  const [checking, setChecking] = useState(true);
  const [hasActiveApplication, setHasActiveApplication] = useState(false);
  const [isAlumni, setIsAlumni] = useState(false);

  useEffect(() => {
    if (authLoading) return;

    if (!email) {
      setHasActiveApplication(false);
      setIsAlumni(false);
      setChecking(false);
      return;
    }

    const normalizedStatus = String(applicant_status || "").trim().toLowerCase();
    const blockedStatuses = [
      "submitted",
      "under review",
      "accepted",
      "approved",
      "pending",
      "in progress",
    ];
    setHasActiveApplication(blockedStatuses.includes(normalizedStatus));

    fetch("/services/supabase/alumni_profiles/retrieve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    })
      .then((r) => r.json())
      .then((data) => {
        const profiles = Array.isArray(data) ? data : data.data || [];
        const hasActive = profiles.some(
          (p: { verification_status?: string }) =>
            String(p.verification_status ?? "").toLowerCase() !== "rejected",
        );
        setIsAlumni(hasActive);
      })
      .catch(() => setIsAlumni(false))
      .finally(() => setChecking(false));
  }, [authLoading, email, applicant_status]);

  const isAlumniAccount = isAlumni || role === "alumni";
  const isDisabled = checking || hasActiveApplication || isAlumniAccount;
  const blockedNote = hasActiveApplication
    ? `You already applied for ${programName}. You can apply again only after your application is rejected.`
    : isAlumniAccount
      ? "You are already an alumni member."
      : "";

  return (
    <div className="inline-flex flex-col items-center gap-2">
      <button
        type="button"
        className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-8 py-3.5 text-lg font-bold text-blue-700 shadow-lg transition-all duration-200 hover:bg-blue-50 hover:shadow-xl cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-600 disabled:hover:bg-slate-300"
        disabled={isDisabled}
        aria-describedby={blockedNote ? "apply-status-note" : undefined}
        onClick={() => {
          if (!email || !isLoggedIn) {
            router.push(`/auth/signin?next=${encodeURIComponent(href)}`);
            return;
          }

          router.push(href);
        }}
      >
        {checking
          ? "Checking..."
          : hasActiveApplication
            ? "Applied"
            : isAlumni
              ? "Alumni"
              : label}
      </button>
      {blockedNote ? (
        <p id="apply-status-note" className="max-w-md text-xs text-blue-100">
          {blockedNote}
        </p>
      ) : null}
    </div>
  );
}
