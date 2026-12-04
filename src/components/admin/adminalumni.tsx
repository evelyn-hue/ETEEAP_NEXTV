"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { LayoutGroup, motion, useReducedMotion } from "framer-motion";
import {
  FiSearch,
  FiEye,
  FiX,
  FiRefreshCw,
  FiDownload,
  FiCheck,
  FiAlertTriangle,
  FiSlash,
  FiLock,
  FiGlobe,
  FiExternalLink,
  FiTrash2,
  FiRotateCcw,
} from "react-icons/fi";
import Fetch_to from "@/utilities/Fetch_to";
import Reveal from "@/components/shared/Reveal";
import Skeleton from "@/components/shared/Skeleton";
import Modal from "@/components/shared/Modal";
import ToastBanner, { type ToastState } from "@/components/shared/Toast";
import {
  type AlumniProfile as BaseAlumniProfile,
  type VerificationStatus,
  type WorkExperience,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
  normalizeVerificationStatus,
  mergePrivacySettings,
  sanitizeHttpUrl,
} from "@/lib/alumni";

type LegacyWorkExperience = {
  companyName?: string;
  roleOrReason?: string;
  workYear?: string;
};

type AlumniProfile = Omit<BaseAlumniProfile, "id" | "created_at" | "work_experiences"> & {
  id: string;
  created_at: string;
  deleted_at?: string | null;
  work_experiences: Array<WorkExperience & LegacyWorkExperience>;
};

const TRASH_RETENTION_DAYS = 30;

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function getDaysRemaining(deletedAt?: string | null): number {
  if (!deletedAt) return TRASH_RETENTION_DAYS;
  const deletedTime = new Date(deletedAt).getTime();
  if (Number.isNaN(deletedTime)) return TRASH_RETENTION_DAYS;
  const elapsedDays = Math.max(0, Math.floor((Date.now() - deletedTime) / (1000 * 60 * 60 * 24)));
  return Math.max(0, TRASH_RETENTION_DAYS - elapsedDays);
}

const STATUS_BADGE_CLASSES: Record<VerificationStatus, string> = {
  pending_verification: "bg-amber-100 text-amber-800",
  verified: "bg-emerald-100 text-emerald-800",
  needs_revision: "bg-orange-100 text-orange-800",
  rejected: "bg-red-100 text-red-800",
};

function VerificationStatusBadge({ status }: { status?: string | null }) {
  const normalized = normalizeVerificationStatus(status);
  const meta = VERIFICATION_STATUS_META[normalized];
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${STATUS_BADGE_CLASSES[normalized]}`}
    >
      {meta.label}
    </span>
  );
}

function PrivacyTag({ isPrivate }: { isPrivate: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
        isPrivate
          ? "bg-slate-200 text-slate-700"
          : "bg-blue-50 text-blue-700"
      }`}
    >
      {isPrivate ? <FiLock size={10} aria-hidden="true" /> : <FiGlobe size={10} aria-hidden="true" />}
      {isPrivate ? "Private" : "Public"}
    </span>
  );
}

function GraduateBadge({ isGraduate }: { isGraduate?: boolean }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
        isGraduate ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
      }`}
    >
      {isGraduate ? "Graduate" : "Non-Graduate"}
    </span>
  );
}

function Detail({
  label,
  value,
  isPrivate,
}: {
  label: string;
  value: string | null | undefined;
  isPrivate?: boolean;
}) {
  return (
    <div>
      <div className="flex items-center gap-2">
        <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
        {isPrivate !== undefined && <PrivacyTag isPrivate={isPrivate} />}
      </div>
      <p className="mt-1 text-sm font-medium text-slate-900 break-words">{value || "N/A"}</p>
    </div>
  );
}

function AlumniActions({
  item,
  onView,
  onDelete,
  onToggleGraduate,
  loading,
}: {
  item: AlumniProfile;
  onView: () => void;
  onDelete: () => void;
  onToggleGraduate: () => void;
  loading: boolean;
}) {
  const isGraduated = Boolean(item.is_graduate);
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <button
        type="button"
        onClick={onView}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
      >
        <FiEye aria-hidden="true" />
        Review
      </button>
      <button
        type="button"
        onClick={onToggleGraduate}
        disabled={loading || isGraduated}
        className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto ${
          isGraduated
            ? "bg-emerald-100 text-emerald-800"
            : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
        }`}
      >
        {isGraduated ? (
          <>
            <FiCheck aria-hidden="true" />
            Graduated
          </>
        ) : (
          "Mark Graduate"
        )}
      </button>
      <button
        type="button"
        onClick={onDelete}
        disabled={loading || isGraduated}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 sm:w-auto"
      >
        <FiX aria-hidden="true" />
        Delete
      </button>
    </div>
  );
}

export default function AdminAlumni() {
  const reduced = useReducedMotion();
  const [alumni, setAlumni] = useState<AlumniProfile[]>([]);
  const [trashedAlumni, setTrashedAlumni] = useState<AlumniProfile[]>([]);
  const [activeTab, setActiveTab] = useState<"active" | "trash">("active");
  const [fetching, setFetching] = useState(true);
  const [query, setQuery] = useState("");
  const [graduateFilter, setGraduateFilter] = useState<"all" | "graduate" | "non-graduate">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | VerificationStatus>("all");
  const [selectedAlumni, setSelectedAlumni] = useState<AlumniProfile | null>(null);
  const [adminRemarks, setAdminRemarks] = useState("");
  const [remarksError, setRemarksError] = useState("");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [confirmModal, setConfirmModal] = useState<{
    show: boolean;
    action: "delete" | "graduate" | "";
    alumniId: string;
    fullName: string;
    isGraduateNow: boolean;
  }>({ show: false, action: "", alumniId: "", fullName: "", isGraduateNow: false });
  const [modalFeedback, setModalFeedback] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  useEffect(() => {
    fetchAlumni();
  }, []);

  const normalizeRows = (rows: AlumniProfile[]): AlumniProfile[] =>
    rows.map((item) => ({
      ...item,
      verification_status: normalizeVerificationStatus(item.verification_status),
      privacy_settings: mergePrivacySettings(item.privacy_settings),
    }));

  const fetchAlumni = async (showSuccessToast = true) => {
    setFetching(true);
    try {
      const [activeResult, trashResult] = await Promise.all([
        Fetch_to("/services/supabase/alumni_profiles/retrieve-all", {}),
        Fetch_to("/services/supabase/alumni_profiles/retrieve-all", { trash: true }),
      ]);

      // Handle the response nesting from Fetch_to
      const alumniData = activeResult.data?.data || activeResult.data;
      const trashData = trashResult.data?.data || trashResult.data;

      if (activeResult.success && Array.isArray(alumniData)) {
        const normalized = normalizeRows(alumniData as AlumniProfile[]);
        setAlumni(normalized);
        if (trashResult.success && Array.isArray(trashData)) {
          setTrashedAlumni(normalizeRows(trashData as AlumniProfile[]));
        }
        if (showSuccessToast) {
          setToast({
            message: `Loaded ${normalized.length} alumni profiles`,
            type: "success",
          });
          setTimeout(() => setToast(null), 3000);
        }
      } else {
        const errorMsg = activeResult.message || "Unknown error";
        console.error("Failed to fetch alumni:", errorMsg);
        setToast({
          message: `Error: ${errorMsg}`,
          type: "error",
        });
        setTimeout(() => setToast(null), 3000);
      }
    } catch (error) {
      console.error("Error fetching alumni:", error);
      setToast({
        message: `Error fetching alumni: ${error instanceof Error ? error.message : "Unknown error"}`,
        type: "error",
      });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setFetching(false);
    }
  };

  const downloadPdf = () => {
    const printWindow = window.open("", "_blank", "width=1200,height=900");
    if (!printWindow) return;

    const rows = sortedAlumni
      .map((item) => {
        const statusLabel =
          VERIFICATION_STATUS_META[normalizeVerificationStatus(item.verification_status)].label;
        const graduateLabel = item.is_graduate ? "Graduate" : "Non-Graduate";
        return `
          <tr>
            <td>${escapeHtml(item.full_name || "N/A")}</td>
            <td>${escapeHtml(item.email || "N/A")}</td>
            <td>${escapeHtml(item.programs?.join(", ") || "N/A")}</td>
            <td>${escapeHtml(item.graduation_year || "N/A")}</td>
            <td>${escapeHtml(statusLabel)}</td>
            <td>${escapeHtml(graduateLabel)}</td>
            <td>${escapeHtml(formatDate(item.created_at))}</td>
          </tr>
        `;
      })
      .join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Alumni Profiles Export</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 24px; color: #0f172a; }
            h1 { margin: 0 0 8px; font-size: 24px; }
            p { margin: 0 0 20px; color: #475569; }
            table { width: 100%; border-collapse: collapse; }
            th, td { border: 1px solid #cbd5e1; padding: 10px; text-align: left; font-size: 12px; }
            th { background: #eff6ff; }
          </style>
        </head>
        <body>
          <h1>Alumni Profiles Export</h1>
          <p>Filtered alumni records ready for PDF download.</p>
          <table>
            <thead>
              <tr>
                <th>Full Name</th>
                <th>Email</th>
                <th>Program</th>
                <th>Graduation Year</th>
                <th>Verification Status</th>
                <th>Graduate Status</th>
                <th>Submitted</th>
              </tr>
            </thead>
            <tbody>
              ${rows || "<tr><td colspan='7'>No alumni profiles found</td></tr>"}
            </tbody>
          </table>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const totals = useMemo(() => {
    return alumni.reduce(
      (acc, item) => {
        if (item.is_graduate) acc.graduates += 1;
        const status = normalizeVerificationStatus(item.verification_status);
        acc[status] += 1;
        return acc;
      },
      {
        graduates: 0,
        pending_verification: 0,
        verified: 0,
        needs_revision: 0,
        rejected: 0,
      }
    );
  }, [alumni]);

  const filteredAlumni = alumni.filter((item) => {
    const status = normalizeVerificationStatus(item.verification_status);
    const haystack = [
      item.full_name,
      item.username || "",
      item.email,
      item.programs?.join(" ") || "",
      item.current_position || "",
      item.company_name || "",
      item.industry_category || "",
      VERIFICATION_STATUS_META[status].label,
      item.is_graduate ? "graduate" : "",
    ]
      .join(" ")
      .toLowerCase();
    if (!haystack.includes(query.toLowerCase())) return false;
    if (statusFilter !== "all" && status !== statusFilter) return false;
    if (graduateFilter === "graduate") return item.is_graduate === true;
    if (graduateFilter === "non-graduate") return !item.is_graduate;
    return true;
  });

  const sortedAlumni = useMemo(() => {
    const statusOrder: Record<VerificationStatus, number> = {
      pending_verification: 0,
      needs_revision: 1,
      verified: 2,
      rejected: 3,
    };
    return [...filteredAlumni].sort((a, b) => {
      const aOrder = statusOrder[normalizeVerificationStatus(a.verification_status)];
      const bOrder = statusOrder[normalizeVerificationStatus(b.verification_status)];
      if (aOrder !== bOrder) return aOrder - bOrder;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [filteredAlumni]);

  const openReviewModal = (item: AlumniProfile) => {
    setSelectedAlumni(item);
    setAdminRemarks(item.admin_remarks || item.remarks || "");
    setRemarksError("");
    setModalFeedback(null);
  };

  const updateVerificationStatus = async (
    id: string,
    nextStatus: VerificationStatus
  ) => {
    const trimmedRemarks = adminRemarks.trim();
    if (nextStatus === "needs_revision" && !trimmedRemarks) {
      setRemarksError("Please enter admin remarks explaining what needs revision.");
      return;
    }
    setRemarksError("");
    setModalFeedback(null);

    const prevAlumni = alumni;
    const prevSelected = selectedAlumni;
    const nextRemarksValue = trimmedRemarks || null;

    setUpdatingId(id);
    setAlumni((prev) =>
      prev.map((item) =>
        item.id === id
          ? {
              ...item,
              verification_status: nextStatus,
              admin_remarks: nextRemarksValue,
              remarks: nextRemarksValue,
            }
          : item
      )
    );
    if (selectedAlumni?.id === id) {
      setSelectedAlumni({
        ...selectedAlumni,
        verification_status: nextStatus,
        admin_remarks: nextRemarksValue,
        remarks: nextRemarksValue,
      });
    }

    try {
      const result = await Fetch_to("/services/supabase/alumni_profiles/update", {
        id,
        verification_status: nextStatus,
        admin_remarks: nextRemarksValue,
      });

      if (result.success) {
        const msg = `Profile marked as ${VERIFICATION_STATUS_META[nextStatus].label}`;
        setModalFeedback({ message: msg, type: "success" });
        setToast({ message: msg, type: "success" });
        setTimeout(() => setToast(null), 3000);
      } else {
        setAlumni(prevAlumni);
        setSelectedAlumni((cur) => (cur?.id === id ? prevSelected : cur));
        const msg = `Failed to update status: ${result.message}`;
        setModalFeedback({ message: msg, type: "error" });
        setToast({ message: msg, type: "error" });
        setTimeout(() => setToast(null), 3000);
      }
    } catch (error) {
      setAlumni(prevAlumni);
      setSelectedAlumni((cur) => (cur?.id === id ? prevSelected : cur));
      const msg = `Error: ${error instanceof Error ? error.message : "Unknown error"}`;
      setModalFeedback({ message: msg, type: "error" });
      setToast({ message: msg, type: "error" });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setUpdatingId(null);
    }
  };

  const openConfirmModal = (
    action: "delete" | "graduate",
    alumniId: string,
    fullName: string,
    isGraduateNow = false,
  ) => {
    setConfirmModal({ show: true, action, alumniId, fullName, isGraduateNow });
  };

  const cancelConfirmModal = () => {
    setConfirmModal({ show: false, action: "", alumniId: "", fullName: "", isGraduateNow: false });
  };

  const confirmModalYes = () => {
    const { action, alumniId, isGraduateNow } = confirmModal;
    cancelConfirmModal();
    if (!alumniId || !action) return;
    if (action === "delete") void deleteAlumni(alumniId);
    else if (action === "graduate") void toggleGraduate(alumniId, isGraduateNow);
  };

  const toggleGraduate = async (id: string, current: boolean) => {
    const prevAlumni = alumni;
    const prevSelected = selectedAlumni;
    const nextGraduate = !current;

    setUpdatingId(id);
    setAlumni((prev) =>
      prev.map((item) => (item.id === id ? { ...item, is_graduate: nextGraduate } : item))
    );
    if (selectedAlumni?.id === id) {
      setSelectedAlumni({ ...selectedAlumni, is_graduate: nextGraduate });
    }

    try {
      const result = await Fetch_to(
        "/services/supabase/alumni_profiles/update",
        { id, is_graduate: nextGraduate }
      );

      if (result.success) {
        setToast({
          message: `Marked as ${nextGraduate ? "graduate" : "non-graduate"}`,
          type: "success",
        });
        setTimeout(() => setToast(null), 3000);
      } else {
        setAlumni(prevAlumni);
        setSelectedAlumni(prevSelected);
        setToast({
          message: `Failed to update: ${result.message}`,
          type: "error",
        });
        setTimeout(() => setToast(null), 3000);
      }
    } catch (error) {
      setAlumni(prevAlumni);
      setSelectedAlumni(prevSelected);
      setToast({
        message: `Error: ${error instanceof Error ? error.message : "Unknown error"}`,
        type: "error",
      });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setUpdatingId(null);
    }
  };

  const deleteAlumni = async (id: string) => {
    const prevAlumni = alumni;
    const prevTrash = trashedAlumni;
    const prevSelected = selectedAlumni;
    const targetItem = alumni.find((item) => item.id === id);
    const optimisticDeletedAt = new Date().toISOString();

    setUpdatingId(id);
    setAlumni((prev) => prev.filter((item) => item.id !== id));
    if (targetItem) {
      setTrashedAlumni((prev) => [
        { ...targetItem, deleted_at: optimisticDeletedAt },
        ...prev,
      ]);
    }
    if (selectedAlumni?.id === id) {
      setSelectedAlumni(null);
    }

    try {
      const result = await Fetch_to("/services/supabase/alumni_profiles/delete", { id });

      if (result.success) {
        const returnedDeletedAt = result.data?.data?.deleted_at;
        if (returnedDeletedAt && targetItem) {
          setTrashedAlumni((prev) =>
            prev.map((item) =>
              item.id === id ? { ...item, deleted_at: returnedDeletedAt } : item
            )
          );
        }
        setToast({
          message: "Alumni profile moved to Trash Bin",
          type: "success",
        });
        setTimeout(() => setToast(null), 3000);
      } else {
        setAlumni(prevAlumni);
        setTrashedAlumni(prevTrash);
        setSelectedAlumni(prevSelected);
        setToast({
          message: `Failed to delete profile: ${result.message}`,
          type: "error",
        });
        setTimeout(() => setToast(null), 3000);
        console.error("Failed to delete profile:", result.message);
      }
    } catch (error) {
      setAlumni(prevAlumni);
      setTrashedAlumni(prevTrash);
      setSelectedAlumni(prevSelected);
      setToast({
        message: `Error deleting profile: ${error instanceof Error ? error.message : "Unknown error"}`,
        type: "error",
      });
      setTimeout(() => setToast(null), 3000);
      console.error("Error deleting profile:", error);
    } finally {
      setUpdatingId(null);
    }
  };

  const restoreAlumni = async (id: string) => {
    const prevAlumni = alumni;
    const prevTrash = trashedAlumni;
    const targetItem = trashedAlumni.find((item) => item.id === id);

    setUpdatingId(id);
    setTrashedAlumni((prev) => prev.filter((item) => item.id !== id));
    if (targetItem) {
      setAlumni((prev) => [{ ...targetItem, deleted_at: null }, ...prev]);
    }

    try {
      const result = await Fetch_to("/services/supabase/alumni_profiles/restore", { id });

      if (result.success) {
        setToast({
          message: "Alumni profile restored successfully!",
          type: "success",
        });
        setTimeout(() => setToast(null), 3000);
      } else {
        setAlumni(prevAlumni);
        setTrashedAlumni(prevTrash);
        setToast({
          message: `Failed to restore profile: ${result.message}`,
          type: "error",
        });
        setTimeout(() => setToast(null), 3000);
      }
    } catch (error) {
      setAlumni(prevAlumni);
      setTrashedAlumni(prevTrash);
      setToast({
        message: `Error restoring profile: ${error instanceof Error ? error.message : "Unknown error"}`,
        type: "error",
      });
      setTimeout(() => setToast(null), 3000);
    } finally {
      setUpdatingId(null);
    }
  };

  const filteredTrashedAlumni = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return trashedAlumni;
    return trashedAlumni.filter((item) => {
      const haystack = [
        item.full_name,
        item.username || "",
        item.email,
        item.programs?.join(" ") || "",
        item.graduation_year || "",
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [trashedAlumni, query]);

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString();
  };

  return (
    <main className="min-h-screen bg-section-warm p-4 pt-16 sm:p-6 sm:pt-16 md:pt-6">
      <ToastBanner toast={toast} position="top-right" onDismiss={() => setToast(null)} />
      <div className="mx-auto max-w-7xl">
        {/* Page Header */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Alumni</p>
          <h1 className="mt-1.5 text-2xl font-bold text-slate-900 font-display tracking-[-0.02em]">Alumni Profiles</h1>
          <p className="mt-1 text-sm text-slate-600">Review and verify alumni profiles, mark graduates, and export records as PDF.</p>
        </div>

        {/* Stats + Actions */}
        <Reveal>
        <div className="mb-6 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30 sm:p-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div className="rounded-xl bg-blue-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-blue-800 tabular-nums">{alumni.length}</p>
                <p className="text-xs uppercase tracking-wide text-blue-700 font-semibold">
                  Total
                </p>
              </div>
              <div className="rounded-xl bg-amber-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-amber-800 tabular-nums">{totals.pending_verification}</p>
                <p className="text-xs uppercase tracking-wide text-amber-700 font-semibold">
                  Pending
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-emerald-800 tabular-nums">{totals.verified}</p>
                <p className="text-xs uppercase tracking-wide text-emerald-700 font-semibold">
                  Verified
                </p>
              </div>
              <div className="rounded-xl bg-orange-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-orange-800 tabular-nums">{totals.needs_revision}</p>
                <p className="text-xs uppercase tracking-wide text-orange-700 font-semibold">
                  Revision
                </p>
              </div>
              <div className="rounded-xl bg-red-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-red-800 tabular-nums">{totals.rejected}</p>
                <p className="text-xs uppercase tracking-wide text-red-700 font-semibold">
                  Rejected
                </p>
              </div>
              <div className="rounded-xl bg-slate-100 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-slate-800 tabular-nums">{totals.graduates}</p>
                <p className="text-xs uppercase tracking-wide text-slate-700 font-semibold">
                  Graduates
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={downloadPdf}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 shadow-sm"
              >
                <FiDownload size={16} aria-hidden="true" />
                Download PDF
              </button>
              <button
                type="button"
                onClick={() => fetchAlumni(true)}
                disabled={fetching}
                className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60 shadow-sm"
              >
                <FiRefreshCw className={fetching ? "animate-spin" : ""} size={16} aria-hidden="true" />
                Refresh
              </button>
            </div>
          </div>
        </div>
        </Reveal>

        {/* Active vs Trash Bin Tabs */}
        <div className="mb-4 flex flex-wrap items-center gap-2" role="tablist" aria-label="Alumni views">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "active"}
            onClick={() => setActiveTab("active")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "active"
                ? "bg-blue-800 text-white shadow-sm"
                : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
            }`}
          >
            Active Profiles
            <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${activeTab === "active" ? "bg-blue-700 text-white" : "bg-slate-100 text-slate-700"}`}>
              {alumni.length}
            </span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "trash"}
            onClick={() => setActiveTab("trash")}
            className={`inline-flex min-h-10 items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold transition ${
              activeTab === "trash"
                ? "bg-slate-800 text-white shadow-sm"
                : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
            }`}
          >
            <FiTrash2 size={15} aria-hidden="true" />
            Trash Bin
            <span className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${activeTab === "trash" ? "bg-slate-700 text-white" : "bg-slate-100 text-slate-700"}`}>
              {trashedAlumni.length}
            </span>
          </button>
        </div>

        {/* Search + Graduate Filter */}
        <search aria-label="Filter alumni profiles" className="block mb-6 space-y-3">
          <div className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 min-h-11 shadow-sm ring-1 ring-transparent focus-within:ring-2 focus-within:ring-blue-500/30 focus-within:border-blue-500 transition-all">
            <FiSearch className="shrink-0 text-slate-500" size={18} aria-hidden="true" />
            <label htmlFor="admin-alumni-search" className="sr-only">Search alumni</label>
            <input
              id="admin-alumni-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, email, program, or status..."
              className="w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500"
            />
          </div>
          {activeTab === "active" && (
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <LayoutGroup id="admin-alumni-status-filter">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Verification status filter">
                {(["all", ...VERIFICATION_STATUSES] as const).map((statusKey) => {
                  const isActive = statusFilter === statusKey;
                  const label =
                    statusKey === "all"
                      ? "All Statuses"
                      : VERIFICATION_STATUS_META[statusKey].label;
                  return (
                    <button
                      key={statusKey}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setStatusFilter(statusKey)}
                      className={`relative inline-flex min-h-10 items-center rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? "text-white"
                          : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="admin-alumni-status-pill"
                          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 450, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-indigo-600"
                        />
                      )}
                      <span className="relative z-10">{label}</span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>

            <LayoutGroup id="admin-alumni-filter">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Graduate filter">
                {(["all", "graduate", "non-graduate"] as const).map((f) => {
                  const isActive = graduateFilter === f;
                  return (
                    <button
                      key={f}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setGraduateFilter(f)}
                      className={`relative inline-flex min-h-10 items-center rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                        isActive
                          ? "text-white"
                          : "bg-white text-slate-700 ring-1 ring-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      {isActive && (
                        <motion.span
                          layoutId="admin-alumni-filter-pill"
                          transition={reduced ? { duration: 0 } : { type: "spring", stiffness: 450, damping: 34 }}
                          className="absolute inset-0 rounded-full bg-blue-600"
                        />
                      )}
                      <span className="relative z-10">
                        {f === "all" ? "All" : f === "graduate" ? "Graduates" : "Non-Graduates"}
                      </span>
                    </button>
                  );
                })}
              </div>
            </LayoutGroup>
          </div>
          )}
        </search>

        {fetching ? (
          <>
            {/* Mobile skeleton */}
            <section className="space-y-4 md:hidden">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30">
                  <div className="flex items-start gap-3">
                    <Skeleton className="h-10 w-10 rounded-full shrink-0" />
                    <div className="min-w-0 flex-1">
                      <Skeleton className="h-5 w-3/4 mb-2" />
                      <Skeleton className="h-4 w-1/2" />
                    </div>
                  </div>
                </div>
              ))}
            </section>
            {/* Desktop skeleton */}
            <section className="hidden md:block overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/30">
              <div className="border-b border-slate-200 px-6 py-4">
                <Skeleton className="h-6 w-48" />
              </div>
              <div className="p-6 space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex gap-6">
                    <Skeleton className="h-5 w-44" />
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-5 w-20" />
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-5 w-20 ml-auto" />
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : activeTab === "active" ? (
          <>
            <Reveal>
            <section className="space-y-4 md:hidden">
              {sortedAlumni.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200/30">
                  No alumni match the current search.
                </div>
              ) : (
                sortedAlumni.map((item) => (
                <article
                  key={item.id}
                  className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-slate-900">{item.full_name}</p>
                      <p className="mt-1 break-all text-sm text-slate-500">{item.email}</p>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <VerificationStatusBadge status={item.verification_status} />
                      <GraduateBadge isGraduate={item.is_graduate} />
                    </div>
                  </div>

                  <div className="mt-4 grid gap-3 text-sm text-slate-700">
                    <div>
                      <p className="text-xs uppercase tracking-wide text-slate-500">Program</p>
                      <p className="mt-1">{item.programs?.join(", ") || "N/A"}</p>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-slate-500">Year</p>
                        <p className="mt-1">{item.graduation_year || "N/A"}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-slate-500">Submitted</p>
                        <p className="mt-1">{formatDate(item.created_at)}</p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-4">
                    <AlumniActions
                      item={item}
                      onView={() => openReviewModal(item)}
                      onDelete={() => openConfirmModal("delete", item.id, item.full_name)}
                      onToggleGraduate={() => openConfirmModal("graduate", item.id, item.full_name, !!item.is_graduate)}
                      loading={updatingId === item.id}
                    />
                  </div>
                </article>
              ))
              )}
            </section>
            </Reveal>

            <Reveal>
            <section className="hidden overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/30 md:block">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-lg font-semibold text-slate-900 tabular-nums">
                  Alumni Profiles ({sortedAlumni.length})
                </h2>
              </div>

              <div
                className="table-scroll-region max-h-[38rem] overflow-y-auto"
                tabIndex={0}
                role="region"
                aria-label="Alumni profiles table"
              >
                <table className="w-full min-w-230">
                  <caption className="sr-only">Verified and candidate alumni profiles</caption>
                  <thead className="sticky top-0 z-10 bg-blue-800 text-left text-sm text-white">
                    <tr>
                      <th scope="col" className="px-6 py-4 font-semibold">Alumni</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Program</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Year</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Submitted</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Status</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {sortedAlumni.map((item) => (
                      <tr key={item.id} className="border-t border-slate-100 hover:bg-blue-50/40 transition-colors">
                        <td className="px-6 py-5">
                          <p className="font-semibold text-slate-900">{item.full_name}</p>
                          <p className="text-sm text-slate-600">{item.email}</p>
                        </td>
                        <td className="px-6 py-5 text-sm text-slate-700">
                          {item.programs?.join(", ") || "N/A"}
                        </td>
                        <td className="px-6 py-5 text-sm text-slate-700 tabular-nums whitespace-nowrap">
                          {item.graduation_year || "N/A"}
                        </td>
                        <td className="px-6 py-5 text-sm text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDate(item.created_at)}
                        </td>
                        <td className="px-6 py-5">
                          <div className="flex flex-col items-start gap-1.5">
                            <VerificationStatusBadge status={item.verification_status} />
                            <GraduateBadge isGraduate={item.is_graduate} />
                          </div>
                        </td>
                        <td className="px-6 py-5">
                          <AlumniActions
                            item={item}
                            onView={() => openReviewModal(item)}
                            onDelete={() => openConfirmModal("delete", item.id, item.full_name)}
                            onToggleGraduate={() => openConfirmModal("graduate", item.id, item.full_name, !!item.is_graduate)}
                            loading={updatingId === item.id}
                          />
                        </td>
                      </tr>
                    ))}

                    {filteredAlumni.length === 0 ? (
                      <tr>
                        <td
                          colSpan={6}
                          className="px-6 py-12 text-center text-sm text-slate-600"
                        >
                          No alumni match the current search.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </section>
            </Reveal>
          </>
        ) : (
          <>
            <div className="mb-4 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Deleted alumni profiles are kept in the Trash Bin for 30 days before being permanently deleted.
            </div>

            <Reveal>
            <section className="space-y-4 md:hidden">
              {filteredTrashedAlumni.length === 0 ? (
                <div className="rounded-3xl bg-white p-8 text-center text-sm text-slate-500 shadow-sm ring-1 ring-slate-200/30">
                  Trash Bin is empty.
                </div>
              ) : (
                filteredTrashedAlumni.map((item) => {
                  const daysLeft = getDaysRemaining(item.deleted_at);
                  return (
                    <article
                      key={item.id}
                      className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-slate-900">{item.full_name}</p>
                          <p className="mt-1 break-all text-sm text-slate-500">{item.email}</p>
                        </div>
                        <span className="shrink-0 rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 tabular-nums">
                          {daysLeft} {daysLeft === 1 ? "day" : "days"} left
                        </span>
                      </div>
                      <div className="mt-4 grid grid-cols-2 gap-3 text-sm text-slate-700">
                        <div className="min-w-0">
                          <p className="text-xs uppercase tracking-wide text-slate-500">Program</p>
                          <p className="mt-1 break-words">{item.programs?.join(", ") || "N/A"}</p>
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs uppercase tracking-wide text-slate-500">Deleted On</p>
                          <p className="mt-1 tabular-nums">{item.deleted_at ? formatDate(item.deleted_at) : "N/A"}</p>
                        </div>
                      </div>
                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() => restoreAlumni(item.id)}
                          disabled={updatingId === item.id || daysLeft <= 0}
                          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                        >
                          <FiRotateCcw aria-hidden="true" />
                          Restore
                        </button>
                      </div>
                    </article>
                  );
                })
              )}
            </section>
            </Reveal>

            <Reveal>
            <section className="hidden overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/30 md:block">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-lg font-semibold text-slate-900 tabular-nums">
                  Trash Bin ({filteredTrashedAlumni.length})
                </h2>
              </div>

              <div
                className="table-scroll-region max-h-[38rem] overflow-y-auto"
                tabIndex={0}
                role="region"
                aria-label="Deleted alumni profiles table"
              >
                <table className="w-full min-w-230">
                  <caption className="sr-only">Deleted alumni profiles in Trash Bin</caption>
                  <thead className="sticky top-0 z-10 bg-slate-800 text-left text-sm text-white">
                    <tr>
                      <th scope="col" className="px-6 py-4 font-semibold">Alumni</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Program</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Deleted Date</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Remaining</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTrashedAlumni.map((item) => {
                      const daysLeft = getDaysRemaining(item.deleted_at);
                      return (
                        <tr key={item.id} className="border-t border-slate-100 hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-5">
                            <p className="font-semibold text-slate-900">{item.full_name}</p>
                            <p className="text-sm text-slate-600">{item.email}</p>
                          </td>
                          <td className="px-6 py-5 text-sm text-slate-700">
                            {item.programs?.join(", ") || "N/A"}
                          </td>
                          <td className="px-6 py-5 text-sm text-slate-600 tabular-nums whitespace-nowrap">
                            {item.deleted_at ? formatDate(item.deleted_at) : "N/A"}
                          </td>
                          <td className="px-6 py-5">
                            <span className="inline-flex items-center rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-800 tabular-nums">
                              {daysLeft} {daysLeft === 1 ? "day" : "days"} left
                            </span>
                          </td>
                          <td className="px-6 py-5">
                            <button
                              type="button"
                              onClick={() => restoreAlumni(item.id)}
                              disabled={updatingId === item.id || daysLeft <= 0}
                              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-60"
                            >
                              <FiRotateCcw aria-hidden="true" />
                              Restore
                            </button>
                          </td>
                        </tr>
                      );
                    })}

                    {filteredTrashedAlumni.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-6 py-12 text-center text-sm text-slate-600"
                        >
                          Trash Bin is empty.
                        </td>
                      </tr>
                    ) : null}
                  </tbody>
                </table>
              </div>
            </section>
            </Reveal>
          </>
        )}

        <Modal
          open={Boolean(selectedAlumni)}
          onClose={() => setSelectedAlumni(null)}
          variant="sheet"
          size="xl"
          labelledBy="admin-alumni-detail-title"
          className="h-dvh flex flex-col overflow-hidden"
        >
          {selectedAlumni && (() => {
            const privacy = mergePrivacySettings(selectedAlumni.privacy_settings);
            const isPriv = (field: string) => privacy[field] === "private";
            const dob = selectedAlumni.date_of_birth || selectedAlumni.birthday;
            return (
            <div className="flex flex-col h-full min-h-0 overflow-hidden bg-white">
              <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-4 bg-white shrink-0">
                <div className="flex items-center gap-4 min-w-0">
                  {selectedAlumni.profile_picture ? (
                    <Image
                      src={selectedAlumni.profile_picture}
                      alt={selectedAlumni.full_name}
                      width={56}
                      height={56}
                      className="h-14 w-14 rounded-2xl object-cover ring-1 ring-slate-200 shrink-0"
                      unoptimized
                    />
                  ) : (
                    <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-blue-100 text-lg font-bold text-blue-700">
                      {selectedAlumni.full_name?.charAt(0)?.toUpperCase() || "A"}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-700">
                        Alumni Profile Review
                      </p>
                      <VerificationStatusBadge status={selectedAlumni.verification_status} />
                      <GraduateBadge isGraduate={selectedAlumni.is_graduate} />
                    </div>
                    <h2 id="admin-alumni-detail-title" className="mt-1 truncate text-2xl font-bold text-slate-900">
                      {selectedAlumni.full_name}
                    </h2>
                    <p className="mt-0.5 truncate text-sm text-slate-600">
                      {selectedAlumni.username ? `@${selectedAlumni.username} · ` : ""}
                      {selectedAlumni.email}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedAlumni(null)}
                  className="icon-hit-target rounded-full p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 shrink-0"
                  aria-label="Close details"
                >
                  <FiX aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain">
                <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[1fr_1fr]">
                  <div className="space-y-6">
                    <section className="rounded-2xl bg-slate-50 p-5">
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                        Personal Information
                      </h3>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <Detail label="Full Name" value={selectedAlumni.full_name} isPrivate={isPriv("full_name")} />
                        <Detail label="Username" value={selectedAlumni.username} isPrivate={isPriv("username")} />
                        <Detail label="First Name" value={selectedAlumni.first_name} isPrivate={isPriv("first_name")} />
                        <Detail label="Middle Name" value={selectedAlumni.middle_name} isPrivate={isPriv("middle_name")} />
                        <Detail label="Last Name" value={selectedAlumni.last_name} isPrivate={isPriv("last_name")} />
                        <Detail label="Email" value={selectedAlumni.email} isPrivate={isPriv("email")} />
                        <Detail label="Contact Number" value={selectedAlumni.contact_number} isPrivate={isPriv("contact_number")} />
                        <Detail label="Date of Birth" value={dob} isPrivate={isPriv("date_of_birth")} />
                        <Detail label="Sex" value={selectedAlumni.sex} isPrivate={isPriv("sex")} />
                        <Detail label="Location" value={selectedAlumni.location} isPrivate={isPriv("location")} />
                        {selectedAlumni.nickname && (
                          <Detail label="Nickname" value={selectedAlumni.nickname} />
                        )}
                      </div>
                    </section>

                    <section className="rounded-2xl bg-slate-50 p-5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                          Academic Information
                        </h3>
                        <PrivacyTag isPrivate={isPriv("programs")} />
                      </div>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <Detail label="Graduation Year" value={selectedAlumni.graduation_year} isPrivate={isPriv("graduation_year")} />
                        <Detail label="Academic Awards" value={selectedAlumni.academic_awards} isPrivate={isPriv("academic_awards")} />
                      </div>
                      {selectedAlumni.programs && selectedAlumni.programs.length > 0 && (
                        <div className="mt-4">
                          <p className="text-xs uppercase tracking-wide text-slate-500">Programs</p>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {selectedAlumni.programs.map((item, idx) => (
                              <span
                                key={`${item}-${idx}`}
                                className="rounded-full bg-indigo-100 px-3 py-1 text-sm font-medium text-indigo-800"
                              >
                                {item}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                      {selectedAlumni.educational_attainments && selectedAlumni.educational_attainments.length > 0 && (
                        <div className="mt-4">
                          <div className="flex items-center gap-2">
                            <p className="text-xs uppercase tracking-wide text-slate-500">Educational Attainment</p>
                            <PrivacyTag isPrivate={isPriv("educational_attainments")} />
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {selectedAlumni.educational_attainments.map((item, idx) => (
                              <span
                                key={`${item}-${idx}`}
                                className="rounded-full bg-blue-100 px-3 py-1 text-sm font-medium text-blue-800"
                              >
                                {item}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}
                    </section>
                  </div>

                  <div className="space-y-6">
                    <section className="rounded-2xl bg-slate-50 p-5">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                          Employment Information
                        </h3>
                        <PrivacyTag isPrivate={isPriv("work_experiences")} />
                      </div>
                      <div className="mt-4 grid gap-4 sm:grid-cols-2">
                        <Detail label="Current Position" value={selectedAlumni.current_position} isPrivate={isPriv("current_position")} />
                        <Detail label="Company Name" value={selectedAlumni.company_name} isPrivate={isPriv("company_name")} />
                        <Detail label="Industry Category" value={selectedAlumni.industry_category} isPrivate={isPriv("industry_category")} />
                      </div>

                      {selectedAlumni.work_experiences && selectedAlumni.work_experiences.length > 0 && (
                        <div className="mt-5 border-t border-slate-200 pt-4">
                          <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Employment History
                          </p>
                          <div className="mt-3 space-y-3">
                            {selectedAlumni.work_experiences.map((work, idx) => {
                              const company = work.company_name || work.companyName || "N/A";
                              const role = work.job_position || work.roleOrReason || "N/A";
                              const period = work.start_date
                                ? `${work.start_date} – ${work.end_date || "Present"}`
                                : work.workYear || "N/A";
                              return (
                                <div key={idx} className="rounded-xl border border-slate-200 bg-white p-3.5">
                                  <p className="font-semibold text-slate-900 text-sm">{role}</p>
                                  <p className="text-sm text-slate-700">{company}</p>
                                  <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500">
                                    <span>{period}</span>
                                    {work.industry_category && <span>· {work.industry_category}</span>}
                                  </div>
                                  {work.description && (
                                    <p className="mt-2 text-xs text-slate-600 leading-relaxed">{work.description}</p>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}
                    </section>

                    {(Boolean(selectedAlumni.skills?.length) ||
                      Boolean(selectedAlumni.certificates?.length) ||
                      Boolean(selectedAlumni.about_me) ||
                      Boolean(selectedAlumni.linkedin_url)) && (
                    <section className="rounded-2xl bg-slate-50 p-5">
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                        Professional Information
                      </h3>

                      {selectedAlumni.skills && selectedAlumni.skills.length > 0 && (
                        <div className="mt-4">
                          <div className="flex items-center gap-2">
                            <p className="text-xs uppercase tracking-wide text-slate-500">Skills</p>
                            <PrivacyTag isPrivate={isPriv("skills")} />
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {selectedAlumni.skills.map((skill, idx) => (
                              <span
                                key={`${skill}-${idx}`}
                                className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-800"
                              >
                                {skill}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedAlumni.certificates && selectedAlumni.certificates.length > 0 && (
                        <div className="mt-4">
                          <div className="flex items-center gap-2">
                            <p className="text-xs uppercase tracking-wide text-slate-500">Certifications &amp; Trainings</p>
                            <PrivacyTag isPrivate={isPriv("certificates")} />
                          </div>
                          <div className="mt-2 flex flex-wrap gap-2">
                            {selectedAlumni.certificates.map((item, idx) => (
                              <span
                                key={`${item}-${idx}`}
                                className="rounded-full bg-purple-100 px-3 py-1 text-xs font-medium text-purple-800"
                              >
                                {item}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {selectedAlumni.about_me && (
                        <div className="mt-4">
                          <div className="flex items-center gap-2">
                            <p className="text-xs uppercase tracking-wide text-slate-500">About Me</p>
                            <PrivacyTag isPrivate={isPriv("about_me")} />
                          </div>
                          <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">{selectedAlumni.about_me}</p>
                        </div>
                      )}

                      {selectedAlumni.linkedin_url && (() => {
                        const safeUrl = sanitizeHttpUrl(selectedAlumni.linkedin_url);
                        return (
                          <div className="mt-4">
                            <div className="flex items-center gap-2">
                              <p className="text-xs uppercase tracking-wide text-slate-500">Resume Link</p>
                              <PrivacyTag isPrivate={isPriv("linkedin_url")} />
                            </div>
                            {safeUrl ? (
                              <a
                                href={safeUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-1 inline-flex items-center gap-1.5 text-sm font-medium text-blue-700 hover:underline break-all"
                              >
                                {safeUrl}
                                <FiExternalLink size={14} aria-hidden="true" />
                              </a>
                            ) : (
                              <p className="mt-1 text-sm text-slate-600 break-all">{selectedAlumni.linkedin_url}</p>
                            )}
                          </div>
                        );
                      })()}
                    </section>
                    )}
                  </div>
                </div>

                {(selectedAlumni.experience || selectedAlumni.transformation) && (
                  <div className="border-t border-slate-200 p-4 sm:p-6">
                    <div className="grid gap-6 lg:grid-cols-2">
                      {selectedAlumni.experience && (
                        <section>
                          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                            ETEEAP Experience
                          </h3>
                          <p className="mt-3 text-sm text-slate-700 leading-relaxed max-w-prose">
                            {selectedAlumni.experience}
                          </p>
                        </section>
                      )}
                      {selectedAlumni.transformation && (
                        <section>
                          <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                            Professional Transformation
                          </h3>
                          <p className="mt-3 text-sm text-slate-700 leading-relaxed max-w-prose">
                            {selectedAlumni.transformation}
                          </p>
                        </section>
                      )}
                    </div>
                  </div>
                )}

                {/* Verification Review Controls */}
                <div className="border-t border-slate-200 bg-slate-50/70 p-4 sm:p-6">
                  <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-800">
                    Admin Verification Decision
                  </h3>
                  <div className="mt-3">
                    <label htmlFor="admin-alumni-remarks" className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Admin Remarks (required when requesting revisions, optional otherwise)
                    </label>
                    <textarea
                      id="admin-alumni-remarks"
                      rows={3}
                      value={adminRemarks}
                      onChange={(e) => {
                        setAdminRemarks(e.target.value);
                        if (remarksError) setRemarksError("");
                      }}
                      placeholder="Provide feedback or reasons for revision/rejection..."
                      className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none"
                    />
                    {remarksError && (
                      <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                        {remarksError}
                      </p>
                    )}
                    {modalFeedback && (
                      <p
                        role="status"
                        className={`mt-2 rounded-lg px-3 py-2 text-xs font-medium ${
                          modalFeedback.type === "success"
                            ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                            : "bg-red-50 text-red-800 border border-red-200"
                        }`}
                      >
                        {modalFeedback.message}
                      </p>
                    )}
                  </div>
                  {(() => {
                    const isVerifiedAlumni = selectedAlumni.verification_status === "verified";
                    return (
                      <div className="mt-4 flex flex-wrap gap-2.5">
                        <button
                          type="button"
                          onClick={() => updateVerificationStatus(selectedAlumni.id, "verified")}
                          disabled={updatingId === selectedAlumni.id || isVerifiedAlumni}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <FiCheck aria-hidden="true" />
                          Approve (Verified)
                        </button>
                        <button
                          type="button"
                          onClick={() => updateVerificationStatus(selectedAlumni.id, "needs_revision")}
                          disabled={updatingId === selectedAlumni.id || isVerifiedAlumni}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-orange-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <FiAlertTriangle aria-hidden="true" />
                          Request Revisions
                        </button>
                        <button
                          type="button"
                          onClick={() => updateVerificationStatus(selectedAlumni.id, "rejected")}
                          disabled={updatingId === selectedAlumni.id || isVerifiedAlumni}
                          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
                        >
                          <FiSlash aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                    );
                  })()}
                </div>
              </div>

              <div className="border-t border-slate-200 px-6 py-4 safe-bottom shrink-0 bg-white flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedAlumni(null)}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>
            );
          })()}
        </Modal>
      </div>

      <Modal open={confirmModal.show} onClose={cancelConfirmModal} size="sm" labelledBy="admin-alumni-confirm-title">
        <div className="p-6">
          <h3 id="admin-alumni-confirm-title" className="text-lg font-semibold text-slate-900">
            {confirmModal.action === "delete"
              ? "Confirm Delete"
              : "Confirm Graduate"}
          </h3>
          <p className="mt-4 text-sm text-slate-600 max-w-prose">
            {confirmModal.action === "delete" && `Are you sure you want to move the alumni profile for ${confirmModal.fullName} to the Trash Bin? It will be permanently deleted after 30 days.`}
            {confirmModal.action === "graduate" &&
              (confirmModal.isGraduateNow
                ? `Are you sure you want to unmark ${confirmModal.fullName} as a graduate?`
                : `Are you sure you want to mark ${confirmModal.fullName} as a graduate?`)}
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <button
              type="button"
              onClick={cancelConfirmModal}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              No
            </button>
            <button
              type="button"
              onClick={confirmModalYes}
              className={`min-h-11 rounded-xl px-4 py-2 text-sm font-semibold text-white ${
                confirmModal.action === "delete"
                  ? "bg-red-600 hover:bg-red-700"
                  : "bg-blue-600 hover:bg-blue-800"
              }`}
            >
              Yes
            </button>
          </div>
        </div>
      </Modal>
    </main>
  );
}
