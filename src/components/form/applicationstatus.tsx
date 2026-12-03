"use client";
import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import api_links from "@/config/api_link.json";
import { AnimatePresence, LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  FileText,
  File,
  Image,
  CheckCircle,
  Upload,
  Trash2,
  Loader,
  AlertCircle,
  Download,
  Lock,
  Clock,
  XCircle,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Reveal from "@/components/shared/Reveal";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Modal from "@/components/shared/Modal";
import ToastBanner, { type ToastState } from "@/components/shared/Toast";
import Skeleton from "@/components/shared/Skeleton";
import {
  ALL_DOCUMENTS,
  isDocumentRequired,
  MAX_FILE_SIZE,
  ALLOWED_MIME_TYPES,
} from "@/lib/documents";

interface Application {
  id: string;
  email: string;
  applicantName: string;
  program: string;
  form_status: "draft" | "Under Review" | "accepted" | "rejected";
  businessName?: string;
  isBusinessOwner?: string;
  created_at?: string;
  [key: string]: string | undefined;
}

type DocumentApprovalStatus = "Pending" | "Verified" | "Needs Revision";

interface MyApplicationResponse {
  success: boolean;
  data: Application | null;
  remarks?: Record<string, { remark: string }>;
  verified?: Record<string, boolean>;
  documentStatuses?: Record<string, DocumentApprovalStatus>;
  meta?: {
    requiredDocumentCount: number;
    requiredUploadedCount: number;
  };
  error?: string;
}

function AlumniStatusCard({ profile }: { profile: Record<string, unknown> }) {
  const status = String(profile.verification_status || "");
  const statusLower = status.toLowerCase();
  const isVerified = statusLower === "verified";
  const isRejected = statusLower === "rejected";

  return (
    <div className="mb-0">
      <div className="flex items-center gap-3 mb-4">
        <h2 className="text-xl font-bold text-gray-800">Alumni Registration</h2>
        <span className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium ${
          isVerified ? "bg-emerald-100 text-emerald-700" :
          isRejected ? "bg-red-100 text-red-700" :
          "bg-amber-100 text-amber-700"
        }`}>
          {isVerified ? "Verified" : isRejected ? "Rejected" : "Pending"}
        </span>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
        <div>
          <span className="text-gray-500">Name:</span>
          <span className="ml-2 font-medium">{String(profile.full_name || "-")}</span>
        </div>
        <div>
          <span className="text-gray-500">Graduation Year:</span>
          <span className="ml-2 font-medium">{String(profile.graduation_year || "-")}</span>
        </div>
        <div>
          <span className="text-gray-500">Programs:</span>
          <span className="ml-2 font-medium">{Array.isArray(profile.programs) ? (profile.programs as string[]).join(", ") : "-"}</span>
        </div>
        <div>
          <span className="text-gray-500">Submitted:</span>
          <span className="ml-2 font-medium">{profile.created_at ? new Date(profile.created_at as string).toLocaleDateString() : "-"}</span>
        </div>
      </div>
      {profile.remarks ? (
        <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg">
          <p className="text-xs text-amber-700 font-medium">Admin Remarks:</p>
          <p className="text-xs text-amber-600 mt-1">{String(profile.remarks)}</p>
        </div>
      ) : null}
    </div>
  );
}

export default function ApplicationStatus() {
  const reduced = useReducedMotion();
  const router = useRouter();
  const searchParams = useSearchParams();

  const [app, setApp] = useState<Application | null>(null);
  const [remarks, setRemarks] = useState<Record<string, { remark: string }>>({});
  const [verified, setVerified] = useState<Record<string, boolean>>({});
  const [documentStatuses, setDocumentStatuses] = useState<Record<string, DocumentApprovalStatus>>({});
  const [uploadingDoc, setUploadingDoc] = useState<string | null>(null);
  const [fileInputs, setFileInputs] = useState<Record<string, File | null>>({});
  const [toast, setToast] = useState<ToastState | null>(null);
  const [loading, setLoading] = useState(true);
  const [draggedOver, setDraggedOver] = useState<string | null>(null);
  const [alumniProfile, setAlumniProfile] = useState<Record<string, unknown> | null>(null);
  const [reminding, setReminding] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3000);
  };

  const isValidFile = (file: File) => {
    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return "File must be a PDF, JPG, or PNG.";
    }
    if (file.size > MAX_FILE_SIZE) {
      return "File must be 5MB or smaller.";
    }
    return null;
  };

  const fetchDetails = async (signal: AbortSignal) => {
    try {
      setLoading(true);
      const response = await fetch(
        "/services/supabase/form/my-application",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({}),
          signal,
        },
      );

      if (response.status === 401) {
        setApp(null);
        return;
      }

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const message = body?.error || `HTTP error ${response.status}`;
        throw new Error(message);
      }

      const payload = (await response.json()) as MyApplicationResponse;
      if (!payload.success) {
        throw new Error(payload.error || "Failed to load application");
      }

      if (!payload.data) {
        setApp(null);
      } else {
        setApp(payload.data);
        setRemarks(payload.remarks || {});
        setVerified(payload.verified || {});
        setDocumentStatuses(payload.documentStatuses || {});
      }
    } catch (err) {
      if ((err as DOMException).name === "AbortError") {
        return;
      }
      console.error("Fetch error:", err);
      showToast((err as Error).message || "Failed to load application", "error");
    } finally {
      setLoading(false);
    }
    // Also fetch alumni profile status
    try {
      const alumniRes = await fetch("/services/supabase/alumni_profiles/retrieve", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      if (alumniRes.ok) {
        const alumniPayload = await alumniRes.json();
        const profiles = alumniPayload?.data || alumniPayload || [];
        const active = Array.isArray(profiles) ? profiles[0] : profiles;
        setAlumniProfile(active || null);
      }
    } catch { /* alumni fetch failed — non-critical */ }
  };

  useEffect(() => {
    const controller = new AbortController();
    fetchDetails(controller.signal);

    const doc = searchParams.get("doc");
    if (doc) {
      setTimeout(() => {
        const el = document.getElementById(`doc-${doc}`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
      }, 400);
    }

    return () => controller.abort();
  }, [searchParams]);

  const handleFileChange = (key: string, file: File | null) => {
    if (!file) {
      setFileInputs((prev) => ({ ...prev, [key]: null }));
      return;
    }

    const validationError = isValidFile(file);
    if (validationError) {
      showToast(validationError, "error");
      return;
    }

    setFileInputs((prev) => ({ ...prev, [key]: file }));
  };

  const handleDragOver = (e: React.DragEvent, key: string) => {
    e.preventDefault();
    setDraggedOver(key);
  };

  const handleDragLeave = () => {
    setDraggedOver(null);
  };

  const handleDrop = (e: React.DragEvent, key: string) => {
    e.preventDefault();
    setDraggedOver(null);
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      const validationError = isValidFile(files[0]);
      if (validationError) {
        showToast(validationError, "error");
        return;
      }
      handleFileChange(key, files[0]);
    }
  };

  const handleResubmit = async (key: string) => {
    const file = fileInputs[key];
    if (!file) {
      showToast("Choose a file to upload", "error");
      return;
    }

    const validationError = isValidFile(file);
    if (validationError) {
      showToast(validationError, "error");
      return;
    }

    if (!app?.id) {
      showToast("Application not available for upload.", "error");
      return;
    }

    setUploadingDoc(key);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("email", app.email);
      formData.append("applicantName", app.applicantName || "");
      formData.append("documentType", key);

      const response = await fetch("/services/supabase/form/submit", {
        method: "POST",
        body: formData,
      });

      if (response.status === 401) {
        setApp(null);
        return;
      }

      if (!response.ok) {
        const body = await response.json().catch(() => null);
        const message = body?.error || "Upload failed";
        throw new Error(message);
      }

      showToast("Document uploaded successfully", "success");
      setFileInputs((p) => ({ ...p, [key]: null }));
      const controller = new AbortController();
      await fetchDetails(controller.signal);
    } catch (err) {
      showToast((err as Error).message || "Upload failed. Please try again.", "error");
      console.error(err);
    } finally {
      setUploadingDoc(null);
    }
  };

  const handleDelete = () => {
    setShowDeleteConfirm(true);
  };

  const confirmDelete = async () => {
    setShowDeleteConfirm(false);

    if (!app?.id) {
      showToast("Application ID is not available.", "error");
      return;
    }

    try {
      const response = await fetch(api_links.form.delete, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: Number(app.id), email: app.email }),
      });

      if (response.status === 401) {
        setApp(null);
        return;
      }

      if (!response.ok) {
        throw new Error("Failed to delete");
      }

      showToast("Application deleted successfully", "success");
      setTimeout(() => router.push("/courses"), 2000);
    } catch (err) {
      showToast("Failed to delete application", "error");
      console.error(err);
    }
  };

  const isMarried = app?.civil_status?.toLowerCase() === "married";
  const isBusinessOwner = app?.isBusinessOwner === "Yes";

  const DOCUMENTS = ALL_DOCUMENTS.map((doc) => ({
    key: doc.key,
    label: doc.shortLabel || doc.label,
    required: isDocumentRequired(doc.key, { isMarried, isBusinessOwner }),
  }));

  const goToDoc = (index: number) => {
    setActiveIndex(Math.max(0, Math.min(DOCUMENTS.length - 1, index)));
  };
  const goPrev = () => goToDoc(activeIndex - 1);
  const goNext = () => goToDoc(activeIndex + 1);

  // Calculate statistics
  const requiredDocuments = DOCUMENTS.filter((document) => document.required);
  const requiredUploadedCount = requiredDocuments.filter((document) => app?.[document.key]).length;
  const uploadedCount = DOCUMENTS.filter((document) => app?.[document.key]).length;
  const missingCount = DOCUMENTS.filter((document) => !app?.[document.key]).length;
  const verifiedCount = DOCUMENTS.filter(
    (doc) => documentStatuses[doc.key] === "Verified" || verified[`${doc.key}_verified`]
  ).length;
  const progressPercentage = requiredDocuments.length > 0
    ? Math.round((requiredUploadedCount / requiredDocuments.length) * 100)
    : 0;

  const handleRemindAdmin = async () => {
    if (!app?.id) return;
    setReminding(true);
    try {
      const res = await fetch("/services/supabase/form/reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: app.email }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        showToast(body?.error || "Failed to send reminder", "error");
        return;
      }
      showToast("Reminder sent to admin", "success");
    } catch (err) {
      showToast((err as Error).message || "Failed to send reminder", "error");
    } finally {
      setReminding(false);
    }
  };

  const handleRevertToDraft = async () => {
    if (!app?.id) return;
    try {
      const res = await fetch("/services/supabase/retrieve_data", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: Number(app.id), form_status: "Draft" }),
      });
      const body = await res.json().catch(() => null);
      if (!res.ok || !body?.success) {
        showToast(body?.error || "Failed to revert to draft", "error");
        return;
      }
      showToast("Application reverted to draft — you may resubmit", "success");
      const controller = new AbortController();
      await fetchDetails(controller.signal);
    } catch (err) {
      showToast((err as Error).message || "Failed to revert", "error");
    }
  };

  const heroSection = (
    <section className="relative w-full h-72 flex items-center justify-center overflow-hidden bg-primary">
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative z-10 text-center px-6">
        <SectionEyebrow className="text-white/85">Application</SectionEyebrow>
        <h1 className="text-4xl md:text-5xl font-bold text-white font-display tracking-[-0.025em]">Status</h1>
        <p className="text-white/85 mt-4 max-w-prose mx-auto">
          Track your application progress, review submitted documents, and manage your enrollment.
        </p>
      </div>
    </section>
  );

  if (loading) {
    return (
      <div>
        {heroSection}
        <div className="max-w-6xl mx-auto px-4 py-20 space-y-8">
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-8 grid md:grid-cols-3 gap-6">
            <div className="md:col-span-2 space-y-3">
              <Skeleton className="h-9 w-2/3" />
              <Skeleton className="h-5 w-1/3" />
              <Skeleton className="h-4 w-40" />
            </div>
            <Skeleton className="h-24 rounded-xl" />
          </div>
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-8 space-y-6">
            <Skeleton className="h-4 w-full rounded-full" />
            <div className="grid md:grid-cols-3 gap-4">
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
              <Skeleton className="h-24 rounded-xl" />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (!app || String(app.form_status || "").toLowerCase().includes("delete")) {
    return (
      <div>
        {heroSection}
        <div className="max-w-6xl mx-auto px-4 py-20">
          {alumniProfile ? (
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-8">
              <AlumniStatusCard profile={alumniProfile} />
              <div className="text-center mt-8 pt-6 border-t border-slate-100">
                <SectionEyebrow className="text-slate-600">Next Step</SectionEyebrow>
                <p className="text-slate-600 mt-2 mb-5 max-w-prose mx-auto">You haven&apos;t submitted a program application yet.</p>
                <button
                  type="button"
                  onClick={() => router.push("/courses")}
                  className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shadow-xs"
                >
                  Apply to a Program
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-lg mx-auto text-center">
              <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-12">
                <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-6">
                  <FileText className="w-8 h-8 text-slate-500" aria-hidden="true" />
                </div>
                <SectionEyebrow className="text-slate-600">Get Started</SectionEyebrow>
                <h2 className="text-2xl font-bold text-slate-900 mt-3 mb-2 font-display">No Applications Yet</h2>
                <p className="text-slate-600 mb-8 max-w-prose mx-auto">
                  No applications found. Choose your path below.
                </p>
                <div className="flex flex-col sm:flex-row gap-4 justify-center">
                  <button
                    type="button"
                    onClick={() => router.push("/courses")}
                    className="flex-1 min-h-11 rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shadow-xs"
                  >
                    Apply to Program
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  const statusLower = String(app.form_status || "").toLowerCase();
  const hasRemarks = Object.keys(remarks).length > 0;
  const hasNeedsRevision = Object.values(documentStatuses).some((s) => s === "Needs Revision");
  const isUnderReview = statusLower === "under review";
  const isOnHoldStatus = statusLower === "on hold";
  const isLocked =
    isUnderReview ||
    statusLower === "accepted" ||
    statusLower === "approve" ||
    statusLower === "approved" ||
    statusLower.includes("delete");
  const readOnly = isLocked;
  const showReminderSection = isUnderReview || isOnHoldStatus;
  const daysSinceSubmit = app?.created_at ? Math.floor((Date.now() - new Date(String(app.created_at)).getTime()) / 86400000) : 0;

  const canEditDoc = (key: string) => {
    if (
      statusLower === "accepted" ||
      statusLower === "approve" ||
      statusLower === "approved" ||
      statusLower.includes("delete")
    ) {
      return false;
    }
    const docStatus = documentStatuses[key];
    if (docStatus === "Verified" || verified[`${key}_verified`]) return false;
    if (docStatus === "Needs Revision" || remarks[key]?.remark) return true;
    if (isLocked) return false;
    if (hasRemarks || hasNeedsRevision) return false;
    return true;
  };

  const getStatusBadgeClass = () => {
    switch (statusLower) {
      case "under review":
        return "bg-blue-50 border border-blue-200 text-blue-700";
      case "accepted":
        return "bg-green-50 border border-green-200 text-green-700";
      case "rejected":
        return "bg-red-50 border border-red-200 text-red-700";
      default:
        return "bg-amber-50 border border-amber-200 text-amber-700";
    }
  };

  return (
    <div>
      {heroSection}

      <ToastBanner toast={toast} position="top-right" onDismiss={() => setToast(null)} />

      <div className="max-w-6xl mx-auto px-4 py-20">
        {/* Status Card */}
        <Reveal>
        <div className="mb-12">
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-8">
            <div className="grid md:grid-cols-3 gap-8">
              <div className="md:col-span-2">
                <h2 className="text-3xl sm:text-4xl font-bold text-slate-900 mb-2">
                  {app.program}
                </h2>
                <p className="text-lg text-slate-700 mb-4">{app.applicantName}</p>
                <div className="flex items-center gap-2 text-sm text-slate-600 tabular-nums">
                  <Clock className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Submitted:{" "}
                    {app.created_at
                      ? new Date(app.created_at).toLocaleDateString()
                      : "N/A"}
                  </span>
                </div>
              </div>
              <div className="md:col-span-1">
                <div className="sticky top-24">
                  <div className="bg-slate-50 rounded-xl p-6 border border-slate-200">
                    <p className="text-sm font-medium text-slate-600 mb-2">Status</p>
                    <div
                      className={`inline-flex px-4 py-2 rounded-full font-semibold text-sm ${getStatusBadgeClass()}`}
                    >
                      <motion.span
                        animate={reduced ? {} : (isUnderReview ? { opacity: [1, 0.6, 1] } : {})}
                        transition={reduced ? undefined : { duration: 2, repeat: Infinity }}
                      >
                        {app.form_status || "Pending"}
                      </motion.span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        </Reveal>

        {/* Reminder — 3/7 business days */}
        {showReminderSection && (
          <div className="mb-12">
            {daysSinceSubmit >= 7 ? (
              <div className="rounded-xl border border-amber-300 bg-amber-50 p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-3">
                  <AlertCircle className="w-6 h-6 text-amber-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-amber-900">Verification time exceeded</p>
                    <p className="text-sm text-amber-800">It has been 7 business days. Your application can be reverted to draft — files will be kept, you may resubmit.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRevertToDraft}
                  className="shrink-0 rounded-xl bg-amber-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-amber-700"
                >
                  Revert to Draft
                </button>
              </div>
            ) : daysSinceSubmit >= 3 ? (
              <div className="rounded-xl border border-blue-200 bg-blue-50 p-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex gap-3">
                  <Clock className="w-6 h-6 text-blue-600 shrink-0" />
                  <div>
                    <p className="font-semibold text-blue-900">Need a follow-up?</p>
                    <p className="text-sm text-blue-800">You can remind the admin. Limited to once every 24 hours.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleRemindAdmin}
                  disabled={reminding}
                  className="shrink-0 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-50"
                >
                  {reminding ? "Sending..." : "Remind Admin"}
                </button>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 flex gap-3">
                <Clock className="w-6 h-6 text-slate-500 shrink-0" />
                <div>
                  <p className="font-semibold text-slate-700">Verification in progress</p>
                  <p className="text-sm text-slate-600">You can send a reminder after 3 business days.</p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Progress Overview */}
        <section className="mb-12">
          <SectionEyebrow className="text-center">Progress</SectionEyebrow>
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-8 font-display">Progress Overview</h2>
        <Reveal>
        <div>
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/30 p-8">

            {/* Progress Bar */}
            <div className="mb-8">
              <div className="flex justify-between items-center mb-3">
                <p className="text-sm font-medium text-slate-700">Documents Uploaded</p>
                <p className="text-sm font-semibold text-blue-700 tabular-nums">{progressPercentage}%</p>
              </div>
              <progress
                value={progressPercentage}
                max={100}
                aria-label="Required documents uploaded"
                className="w-full h-3 rounded-full overflow-hidden accent-blue-600 [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-blue-600 [&::-moz-progress-bar]:bg-blue-600"
              />
              <p className="text-xs text-slate-600 mt-2 tabular-nums">
                {uploadedCount} of {DOCUMENTS.length} documents uploaded
              </p>
            </div>

            {/* Statistics Cards */}
            <div className="grid md:grid-cols-3 gap-4">
              <div className="bg-blue-50 border border-blue-100 rounded-xl p-4">
                <p className="text-xs font-medium text-blue-700 uppercase mb-2">Uploaded</p>
                <p className="text-3xl font-bold text-blue-900 tabular-nums">{uploadedCount}</p>
              </div>
              <div className="bg-red-50 border border-red-100 rounded-xl p-4">
                <p className="text-xs font-medium text-red-700 uppercase mb-2">Missing</p>
                <p className="text-3xl font-bold text-red-900 tabular-nums">{missingCount}</p>
              </div>
              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4">
                <p className="text-xs font-medium text-emerald-700 uppercase mb-2">Verified</p>
                <p className="text-3xl font-bold text-emerald-900 tabular-nums">{verifiedCount}</p>
              </div>
            </div>
          </div>
        </div>
        </Reveal>

        </section>

        {/* Read-only Mode Banner */}
        {readOnly && (
          <div className="mb-12 bg-amber-50 border border-amber-200 rounded-xl p-6 flex gap-4">
            <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-amber-900 mb-1">Application Read-Only</p>
              <p className="text-sm text-amber-800">
                This application is now read-only. Document uploads have been disabled.
              </p>
            </div>
          </div>
        )}

        {/* Documents Section */}
        <section>
          <SectionEyebrow className="text-center">Requirements</SectionEyebrow>
          <h2 className="text-3xl font-bold text-center text-gray-900 mb-8 font-display">Documents & Status</h2>

          {/* Toolbar */}
          {(statusLower.includes("reject") || statusLower.includes("draft")) && (
            <div className="flex flex-wrap items-center justify-end gap-4 mb-6">
              <button
                type="button"
                onClick={handleDelete}
                className="inline-flex min-h-11 items-center gap-2 px-4 py-2 rounded-xl border-2 border-red-600 text-red-700 font-medium hover:bg-red-50 transition text-sm"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Delete Application
              </button>
            </div>
          )}

        <Reveal>
        <div className="mb-12">
          {/* Step Indicator */}
          <div className="flex items-center justify-between mb-6">
            <button
              type="button"
              onClick={goPrev}
              disabled={activeIndex === 0}
              className="inline-flex min-h-11 items-center gap-1 px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Previous
            </button>
            <p className="text-sm font-semibold text-slate-700 tabular-nums">
              File {activeIndex + 1} of {DOCUMENTS.length}
            </p>
            <button
              type="button"
              onClick={goNext}
              disabled={activeIndex === DOCUMENTS.length - 1}
              className="inline-flex min-h-11 items-center gap-1 px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Next
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <LayoutGroup id="app-status-doc-dots">
            <div className="flex flex-wrap justify-center gap-3 mb-8">
              {DOCUMENTS.map((d, i) => {
                const isActive = i === activeIndex;
                return (
                  <button
                    key={d.key}
                    type="button"
                    onClick={() => goToDoc(i)}
                    aria-label={`Go to ${d.label}`}
                    aria-current={isActive ? "step" : undefined}
                    title={d.label}
                    className={`icon-hit-target relative h-3 rounded-full transition-colors duration-200 ${
                      isActive ? "w-8 bg-blue-600" : "w-3 bg-slate-300 hover:bg-slate-400"
                    }`}
                  />
                );
              })}
            </div>
          </LayoutGroup>

          <div className="mx-auto max-w-2xl">
          <AnimatePresence mode="wait">
          {(() => {
            const d = DOCUMENTS[activeIndex];
              const val = app[d.key];
              const remark = remarks[d.key]?.remark || null;
              const docStatus = documentStatuses[d.key] ?? "Pending";
              const isVerified = docStatus === "Verified" || verified[`${d.key}_verified`];
              const needsRevision = docStatus === "Needs Revision" || Boolean(remark);

              const getDocIcon = () => {
                if (d.key.includes("picture")) return <Image className="w-5 h-5" />;
                if (
                  d.key.includes("pdf") ||
                  d.key.includes("transcript") ||
                  d.key.includes("form")
                )
                  return <File className="w-5 h-5" />;
                return <FileText className="w-5 h-5" />;
              };

              return (
                <motion.div
                  id={`doc-${d.key}`}
                  key={d.key}
                  initial={reduced ? undefined : { opacity: 0, y: 6 }}
                  animate={reduced ? undefined : { opacity: 1, y: 0 }}
                  exit={reduced ? undefined : { opacity: 0, y: -6 }}
                  transition={{ type: "spring", stiffness: 420, damping: 32 }}
                  className={`rounded-2xl border transition-shadow duration-300 ${
                    isVerified
                      ? "bg-emerald-50 border-emerald-200"
                      : val
                      ? "bg-white border-slate-200 hover:shadow-md"
                      : "bg-slate-50 border-slate-200"
                  }`}
                >
                  <div className="p-6">
                    {/* Document Header */}
                    <div className="flex items-start justify-between mb-4">
                      <div className="flex items-center gap-3">
                        <div
                          className={`p-2 rounded-lg ${
                            isVerified
                              ? "bg-emerald-100 text-emerald-600"
                              : val
                              ? "bg-blue-100 text-blue-600"
                              : "bg-gray-200 text-gray-600"
                          }`}
                        >
                          {getDocIcon()}
                        </div>
                        <div>
                          <h3 className="font-semibold text-gray-900">{d.label}</h3>
                          <p className="text-xs text-gray-500">
                            {d.required ? "Required" : "Optional"}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Status Badges */}
                    <div className="flex flex-wrap gap-2 mb-4">
                      {isVerified ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-emerald-100 text-emerald-700">
                          <CheckCircle className="w-3 h-3" />
                          Verified
                        </span>
                      ) : needsRevision ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
                          <XCircle className="w-3 h-3" />
                          Needs Revision
                        </span>
                      ) : val ? (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                          <Clock className="w-3 h-3" />
                          Pending
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-red-100 text-red-700">
                          Missing
                        </span>
                      )}
                    </div>

                    {/* File Preview */}
                    {val ? (
                      <div className="mb-4 space-y-3">
                        {val.split(",").map((fileUrl, urlIndex) => {
                          const singleUrl = fileUrl.trim();
                          if (!singleUrl) return null;
                          const isImage = /\.(jpe?g|png|gif|webp)(\?|$)/i.test(singleUrl) || (singleUrl.startsWith("data:") && singleUrl.includes("image/"));
                          const isPdf = /\.pdf(\?|$)/i.test(singleUrl) || (singleUrl.startsWith("data:") && singleUrl.includes("application/pdf"));
                          return (
                            <div key={urlIndex} className="space-y-2">
                              {isImage ? (
                                <div className="rounded-lg border border-gray-200 overflow-hidden">
                                  <img
                                    src={singleUrl}
                                    alt={`${d.label} ${urlIndex + 1}`}
                                    className="w-full max-h-64 object-contain bg-gray-50"
                                  />
                                </div>
                              ) : isPdf ? (
                                <div className="rounded-lg border border-gray-200 overflow-hidden">
                                  <iframe
                                    src={singleUrl}
                                    title={`${d.label} ${urlIndex + 1}`}
                                    loading="lazy"
                                    className="w-full h-64"
                                  />
                                </div>
                              ) : (
                                <a
                                  href={singleUrl}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block px-3 py-2 bg-blue-50 text-blue-700 rounded-lg text-sm font-medium hover:bg-blue-100 transition text-center"
                                >
                                  View File {val.includes(",") ? `#${urlIndex + 1}` : ""}
                                </a>
                              )}
                              <div className="flex justify-end">
                                <a
                                  href={singleUrl}
                                  download
                                  target="_blank"
                                  rel="noreferrer"
                                  className="inline-flex items-center gap-2 px-3 py-1.5 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition text-xs font-medium"
                                >
                                  <Download className="w-3.5 h-3.5" /> Download {val.includes(",") ? `File ${urlIndex + 1}` : ""}
                                </a>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="mb-4 p-3 bg-gray-100 rounded-lg text-center text-sm text-gray-600">
                        Not uploaded yet
                      </div>
                    )}

                    {/* Remarks */}
                    {remark && (
                      <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg space-y-2">
                        <div className="flex gap-2">
                          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                          <p className="text-xs text-amber-800 font-medium">{remark}</p>
                        </div>
                        {canEditDoc(d.key) && (
                          <div className="pt-2 border-t border-amber-200/70">
                            <label
                              htmlFor={`applicant-remark-${d.key}`}
                              className="block text-[11px] font-semibold text-amber-900 mb-1"
                            >
                              Your Note / Revision Remark (optional)
                            </label>
                            <input
                              id={`applicant-remark-${d.key}`}
                              type="text"
                              placeholder="Explain your revision or add a note for the admin..."
                              className="w-full rounded-lg border border-amber-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                            />
                          </div>
                        )}
                      </div>
                    )}

                    {/* Upload Section — only remarked file editable */}
                    {canEditDoc(d.key) ? (
                      <div
                        onDragOver={(e) => handleDragOver(e, d.key)}
                        onDragLeave={handleDragLeave}
                        onDrop={(e) => handleDrop(e, d.key)}
                        className={`border-2 border-dashed rounded-lg p-4 transition ${
                          draggedOver === d.key
                            ? "border-blue-500 bg-blue-50"
                            : "border-gray-300 hover:border-blue-400"
                        }`}
                      >
                        <label className="block cursor-pointer">
                          <input
                            id={`file-input-${d.key}`}
                            className="hidden"
                            type="file"
                            accept=".pdf,.jpg,.jpeg,.png"
                            onChange={(e) =>
                              handleFileChange(d.key, e.target.files?.[0] || null)
                            }
                          />
                          <div className="text-center py-2">
                            <Upload className="w-6 h-6 text-gray-400 mx-auto mb-2" />
                            <p className="text-sm font-medium text-gray-700">
                              {fileInputs[d.key]?.name || "Drop file or click to select"}
                            </p>
                            <p className="text-xs text-gray-500 mt-1">
                              PDF, JPG, JPEG, PNG (Max 5MB)
                            </p>
                          </div>
                        </label>
                      </div>
                    ) : isVerified ? (
                      <div className="flex items-center gap-2 p-3 bg-emerald-100 rounded-lg text-sm font-medium text-emerald-700">
                        <Lock className="w-4 h-4" />
                        Document verified. Editing disabled.
                      </div>
                    ) : null}

                    {/* Upload Button — only remarked file */}
                    {canEditDoc(d.key) && (
                      <button
                        type="button"
                        disabled={!fileInputs[d.key] || uploadingDoc === d.key}
                        onClick={() => handleResubmit(d.key)}
                        className="w-full min-h-11 mt-3 px-4 py-2.5 bg-blue-600 text-white rounded-xl hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition font-medium flex items-center justify-center gap-2"
                      >
                        {uploadingDoc === d.key ? (
                          <>
                            <Loader className="w-4 h-4 animate-spin" aria-hidden="true" />
                            Uploading...
                          </>
                        ) : (
                          <>
                            <Upload className="w-4 h-4" aria-hidden="true" />
                            {val ? "Resubmit" : "Upload"}
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </motion.div>
              );
          })()}
          </AnimatePresence>
          </div>

          {/* Bottom Nav */}
          <div className="mt-8 flex items-center justify-between">
            <button
              type="button"
              onClick={goPrev}
              disabled={activeIndex === 0}
              className="inline-flex min-h-11 items-center gap-1 px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
              Previous
            </button>
            <p className="text-sm font-semibold text-slate-700 tabular-nums">
              File {activeIndex + 1} of {DOCUMENTS.length}
            </p>
            <button
              type="button"
              onClick={goNext}
              disabled={activeIndex === DOCUMENTS.length - 1}
              className="inline-flex min-h-11 items-center gap-1 px-4 py-2 rounded-xl border border-slate-300 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
            >
              Next
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        </Reveal>
        </section>

        {/* Alumni registration status */}
        {alumniProfile ? (
          <Reveal>
          <div className="mt-8 bg-white rounded-2xl shadow-sm p-8">
            <AlumniStatusCard profile={alumniProfile} />
          </div>
          </Reveal>
        ) : null}
      </div>

      <Modal open={showDeleteConfirm} onClose={() => setShowDeleteConfirm(false)} size="sm" labelledBy="delete-app-modal-title">
        <div className="p-6">
          <h3 id="delete-app-modal-title" className="text-lg font-semibold text-slate-900">Delete Application?</h3>
          <p className="mt-3 text-sm text-slate-600 max-w-prose">
            Delete this application? This action cannot be undone.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(false)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="min-h-11 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Delete Application
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

