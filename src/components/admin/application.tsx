"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Check,
  Clock,
  ExternalLink,
  Loader2,
  RotateCcw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import apiLinks from "@/config/api_link.json";
import Reveal from "@/components/shared/Reveal";
import { motion, useReducedMotion } from "framer-motion";
import { Fetch_to } from "@/utilities";
import Skeleton from "@/components/shared/Skeleton";
import Modal from "@/components/shared/Modal";
import ToastBanner, { type ToastState } from "@/components/shared/Toast";
import Combobox from "@/components/shared/Combobox";
import { ALL_DOCUMENTS } from "@/lib/documents";

type DocumentStatus = "Pending" | "Verified" | "Needs Revision";
type FormStatus = "Under Review" | "Approve" | "Reject" | "On Hold" | "Defer" | "Draft" | "Delete";

type DocumentDefinition = {
  id: string;
  label: string;
  required?: boolean;
  note?: string;
};

type DocumentItem = {
  id: string;
  label: string;
  required?: boolean;
  note?: string;
  fileUrl?: string;
  status: DocumentStatus;
  remark: string;
};

type ApplicationRecord = {
  id: number;
  applicant: string;
  email: string;
  civilStatus: string;
  program: string;
  date: string;
  status: FormStatus;
  businessOwner: "Yes" | "No";
  businessName: string;
  documents: DocumentItem[];
};

type PendingAction = {
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  execute: () => void;
};

type ApprovalEntry = {
  documentId?: string;
  status?: DocumentStatus;
  remark?: string;
};

type FormRow = {
  id: number;
  created_at?: string;
  email?: string;
  applicantName?: string;
  civil_status?: string;
  program?: string;
  form_status?: string;
  isBusinessOwner?: string;
  businessName?: string;
  forms_approvals?: unknown;
  letterOfIntent?: string | null;
  resume?: string | null;
  picture?: string | null;
  applicationForm?: string | null;
  recommendationLetter?: string | null;
  schoolCredentials?: string | null;
  highSchoolDiploma?: string | null;
  transcript?: string | null;
  birthCertificate?: string | null;
  marriageCertificate?: string | null;
  employmentCertificate?: string | null;
  nbiClearance?: string | null;
  businessRegistration?: string | null;
  certificates?: string | null;
};

const baseDocuments: DocumentDefinition[] = ALL_DOCUMENTS.map((doc, idx) => ({
  id: doc.key,
  label: `${String.fromCharCode(65 + idx)}. ${doc.label}${doc.maxFiles > 1 ? ` (${doc.maxFiles} max)` : ""}`,
  required: doc.required,
  note: doc.note || doc.conditionalNote,
}));

function normalizeFormStatus(status?: string): FormStatus {
  const normalized = String(status ?? "").toLowerCase().trim();
  if (normalized === "approve" || normalized === "approved") return "Approve";
  if (normalized === "reject" || normalized === "rejected") return "Reject";
  if (normalized === "under review") return "Under Review";
  if (normalized === "on hold") return "On Hold";
  if (normalized === "defer") return "Defer";
  if (normalized === "delete") return "Delete";
  return "Draft";
}

function parseApprovals(value: unknown): ApprovalEntry[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is ApprovalEntry => Boolean(entry && typeof entry === "object"));
}

function mapRowToApplication(row: FormRow): ApplicationRecord {
  const approvals = parseApprovals(row.forms_approvals);
  const approvalMap = new Map<string, ApprovalEntry>();
  approvals.forEach((entry) => {
    const key = String(entry.documentId ?? "").trim();
    if (!key) return;
    approvalMap.set(key, entry);
  });

  const documents = baseDocuments.map((doc) => {
    const approval = approvalMap.get(doc.id);
    const rawStatus = String(approval?.status ?? "").trim();
    const status: DocumentStatus =
      rawStatus === "Verified"
        ? "Verified"
        : rawStatus === "Needs Revision" || rawStatus === "Rejected"
          ? "Needs Revision"
          : "Pending";

    return {
      id: doc.id,
      label: doc.label,
      required: doc.required,
      note: doc.note,
      fileUrl: String(row[doc.id as keyof FormRow] ?? "") || undefined,
      status,
      remark: String(approval?.remark ?? ""),
    };
  });

  return {
    id: row.id,
    applicant: String(row.applicantName ?? "Unknown Applicant"),
    email: String(row.email ?? "-"),
    civilStatus: String(row.civil_status ?? "-"),
    program: String(row.program ?? "-") || "-",
    date: String(row.created_at ?? "-").slice(0, 10) || "-",
    status: normalizeFormStatus(row.form_status),
    businessOwner: String(row.isBusinessOwner ?? "No") === "Yes" ? "Yes" : "No",
    businessName: String(row.businessName ?? ""),
    documents,
  };
}

function StatusPill({ status }: { status: DocumentStatus | FormStatus }) {
  const styles =
    status === "Verified" || status === "Approve"
      ? "bg-green-100 text-green-800"
      : status === "On Hold"
        ? "bg-amber-100 text-amber-800"
        : status === "Needs Revision" || status === "Reject"
          ? "bg-red-100 text-red-800"
          : status === "Delete"
            ? "bg-slate-200 text-slate-700"
          : status === "Under Review"
            ? "bg-blue-100 text-blue-800"
            : "bg-yellow-100 text-yellow-800";

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles}`}>
      {status}
    </span>
  );
}

function ApplicationActions({
  onView,
  onAccept,
  onOnHold,
  onDelete,
  onRestore,
  currentStatus,
  isDeleted,
  hasRejectedDocs = false,
}: {
  onView: () => void;
  onAccept: () => void;
  onOnHold: () => void;
  onDelete: () => void;
  onRestore: () => void;
  currentStatus: FormStatus;
  isDeleted: boolean;
  hasRejectedDocs?: boolean;
}) {
  const isUnderReview = currentStatus === "Under Review";
  const isOnHold = currentStatus === "On Hold";
  const isRejected = currentStatus === "Reject";
  const canDelete = isUnderReview || isRejected;
  const canApprove = isUnderReview || (isOnHold && !hasRejectedDocs);
  const canOnHold = isUnderReview;

  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
      <button
        type="button"
        onClick={onView}
        className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors sm:w-auto"
      >
        <ExternalLink size={16} aria-hidden="true" />
        Review
      </button>
      {isDeleted ? (
        <button
          type="button"
          onClick={onRestore}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600 transition-colors sm:w-auto"
        >
          <RotateCcw size={16} aria-hidden="true" />
          Restore
        </button>
      ) : (
        <>
          <button
            type="button"
            onClick={onAccept}
            disabled={!canApprove}
            title={isOnHold && hasRejectedDocs ? "Applicant must fix remarked files before approval" : undefined}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-green-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Check size={16} aria-hidden="true" />
            Approve
          </button>
          <button
            type="button"
            onClick={onOnHold}
            disabled={!canOnHold}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-600 transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Clock size={16} aria-hidden="true" />
            On Hold
          </button>
          <button
            type="button"
            onClick={onDelete}
            disabled={!canDelete}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
          >
            <Trash2 size={16} aria-hidden="true" />
            Delete
          </button>
        </>
      )}
    </div>
  );
}

function DocumentCard({
  document,
  onStatusChange,
  onRemarkChange,
  onRemarkSave,
  isSaving,
  disabled,
  selected = false,
  onSelectToggle,
}: {
  document: DocumentItem;
  onStatusChange: (status: DocumentStatus, remark: string) => void;
  onRemarkChange: (remark: string) => void;
  onRemarkSave: (remark: string) => void;
  isSaving?: boolean;
  disabled?: boolean;
  selected?: boolean;
  onSelectToggle?: () => void;
}) {
  const reduced = useReducedMotion();
  return (
    <motion.div
      className={`rounded-2xl border bg-white p-4 shadow-sm transition-colors ${
        selected ? "border-blue-500 ring-2 ring-blue-500/20" : "border-slate-200"
      }`}
      whileHover={reduced ? undefined : { y: -2 }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          {onSelectToggle ? (
            <input
              type="checkbox"
              checked={selected}
              onChange={onSelectToggle}
              disabled={disabled}
              aria-label={`Select ${document.label}`}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50"
            />
          ) : null}
          <div>
            <p className="text-sm font-semibold text-slate-900">{document.label}</p>
          {document.note ? (
            <p className="mt-1 text-xs text-slate-600">{document.note}</p>
          ) : null}
          {document.required ? (
            <p className="mt-2 text-[11px] uppercase tracking-wide text-slate-600 font-semibold">
              Required
            </p>
          ) : (
            <p className="mt-2 text-[11px] uppercase tracking-wide text-slate-600">
              Optional
            </p>
          )}
        </div>
        </div>
        <StatusPill status={document.status} />
      </div>

      <div className="mt-3">
        {document.fileUrl ? (
          <div className="flex flex-col gap-1.5">
            {document.fileUrl.split(",").map((url, i) => {
              const cleanUrl = url.trim();
              if (!cleanUrl) return null;
              const isMulti = document.fileUrl!.includes(",");
              return (
                <a
                  key={i}
                  href={cleanUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-9 items-center gap-2 text-sm font-medium text-blue-700 underline hover:text-blue-900"
                >
                  <ExternalLink size={14} aria-hidden="true" />
                  {isMulti ? `View file ${i + 1}` : "View uploaded file"}
                </a>
              );
            })}
          </div>
        ) : (
          <p className="text-xs text-slate-600">No uploaded file for this document yet.</p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => onStatusChange("Verified", document.remark)}
          disabled={disabled}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            document.status === "Verified"
              ? "bg-green-700 ring-2 ring-green-500/40"
              : "bg-green-600 hover:bg-green-700"
          }`}
        >
          <Check size={16} aria-hidden="true" />
          Verify
        </button>
        <button
          type="button"
          onClick={() => onStatusChange("Needs Revision", document.remark)}
          disabled={disabled}
          className={`inline-flex min-h-11 items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            document.status === "Needs Revision"
              ? "bg-amber-600 ring-2 ring-amber-500/40"
              : "bg-amber-500 hover:bg-amber-600"
          }`}
        >
          <Clock size={16} aria-hidden="true" />
          Needs Revision
        </button>
      </div>

      <label className="mt-4 block">
        <span className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
          Remark
        </span>
        <textarea
          value={document.remark}
          onChange={(e) => onRemarkChange(e.target.value)}
          rows={3}
          placeholder={disabled ? "Document review is locked." : "Add a remark for this document..."}
          disabled={disabled}
          className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-700/20 disabled:cursor-not-allowed disabled:bg-slate-100"
        />
        <button
          type="button"
          onClick={() => onRemarkSave(document.remark)}
          disabled={disabled || isSaving}
          className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:bg-blue-400 disabled:cursor-not-allowed"
        >
          {isSaving ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              Saving...
            </>
          ) : (
            "Send"
          )}
        </button>
      </label>
    </motion.div>
  );
}

export default function Application() {
  const [applications, setApplications] = useState<ApplicationRecord[]>([]);
  const [query, setQuery] = useState("");
  const [programFilter, setProgramFilter] = useState("All Programs");
  const [statusFilter, setStatusFilter] = useState("All Status");
  const [dateFilter, setDateFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [selectedApplication, setSelectedApplication] =
    useState<ApplicationRecord | null>(null);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [savingRemark, setSavingRemark] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);
  const [graduateEmails, setGraduateEmails] = useState<Set<string>>(new Set());
  const [graduationYear, setGraduationYear] = useState("");
  const [markingGraduate, setMarkingGraduate] = useState(false);

  const syncApplication = (updated: ApplicationRecord) => {
    setApplications((prev) => prev.map((item) => (item.id === updated.id ? updated : item)));
    setSelectedApplication((prev) => (prev && prev.id === updated.id ? updated : prev));
  };

  const openConfirmation = (action: PendingAction) => {
    setPendingAction(action);
  };

  const closeConfirmation = () => {
    setPendingAction(null);
  };

  const showToast = (message: string, type: "success" | "error" | "info" = "info") => {
    setToast({ message, type });
    window.setTimeout(() => setToast(null), 3000);
  };

  const fetchApplications = async () => {
    setLoading(true);
    setError("");

    const response = await Fetch_to(apiLinks.retrieve_data, {
      page: 1,
      limit: 200,
    });

    if (!response.success) {
      setError(response.message || "Failed to retrieve applications.");
      setLoading(false);
      return;
    }

    const payload = Array.isArray(response.data?.message) ? response.data.message : [];
    const mapped = payload.map((row: FormRow) => mapRowToApplication(row));

    setApplications(mapped);
    setLoading(false);
  };

  useEffect(() => {
    const verifyAndLoad = async () => {
      const response = await Fetch_to(apiLinks.jwt.verify);
      const resolvedEmail = String(
        response.data?.message?.final_data?.data?.[0]?.email ?? "admin@admin.com",
      );

      setAdminEmail(resolvedEmail);
      await fetchApplications();
    };

    void verifyAndLoad();
  }, []);

  useEffect(() => {
    const fetchGraduates = async () => {
      try {
        const result = await Fetch_to("/services/supabase/alumni_profiles/retrieve-all", {});
        const rows = Array.isArray(result.data) ? result.data : (result.data?.data || []);
        const marked = new Set<string>();
        (rows as Array<{ email?: string; is_graduate?: boolean }>).forEach((row) => {
          if (row.email && row.is_graduate === true) {
            marked.add(String(row.email).trim().toLowerCase());
          }
        });
        setGraduateEmails(marked);
      } catch (error) {
        console.error("Failed to fetch graduates:", error);
      }
    };
    void fetchGraduates();
  }, []);

  const filteredApplications = useMemo(() => {
    const q = query.toLowerCase();
    return applications.filter((item) => {
      const haystack = `${item.applicant} ${item.email} ${item.program} ${item.date} ${item.status}`.toLowerCase();
      const matchesQuery = haystack.includes(q);
      const matchesProgram =
        programFilter === "All Programs" || item.program === programFilter;
      const matchesStatus =
        statusFilter === "All Status" || item.status === statusFilter;
      const matchesDate = !dateFilter || item.date === dateFilter;
      return matchesQuery && matchesProgram && matchesStatus && matchesDate;
    });
  }, [applications, query, programFilter, statusFilter, dateFilter]);

  const programOptions = useMemo(() => {
    const basePrograms = [
      "All Programs",
      "Bachelor of Science in Hospitality Management",
      "Bachelor of Science in Business Administration - Human Resource Management",
    ];

    const applicationPrograms = applications
      .map((item) => item.program)
      .filter((program) => !basePrograms.includes(program));

    return [...basePrograms, ...new Set(applicationPrograms)];
  }, [applications]);

  const downloadPdf = () => {
    const printWindow = window.open("", "_blank", "width=1200,height=900");
    if (!printWindow) return;

    const rows = filteredApplications
      .map(
        (item) => `
          <tr>
            <td>${item.applicant}</td>
            <td>${item.email}</td>
            <td>${item.program}</td>
            <td>${item.date}</td>
            <td>${item.status}</td>
            <td>${item.documents.length}</td>
          </tr>
        `
      )
      .join("");

    printWindow.document.write(`
      <html>
        <head>
          <title>Applications Export</title>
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
          <h1>Applications Export</h1>
          <p>Filtered application list ready for PDF download.</p>
          <table>
            <thead>
              <tr>
                <th>Applicant</th>
                <th>Email</th>
                <th>Program</th>
                <th>Date</th>
                <th>Status</th>
                <th>Documents</th>
              </tr>
            </thead>
            <tbody>
              ${rows || "<tr><td colspan='6'>No applications found</td></tr>"}
            </tbody>
          </table>
        </body>
      </html>
    `);
    printWindow.document.close();
    printWindow.focus();
    printWindow.print();
  };

  const updateApplicationStatus = (
    id: number,
    status: FormStatus
  ) => {
    const prevApps = applications;
    const prevSelected = selectedApplication;

    // Optimistic update with snapshot rollback
    setApplications((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status } : item))
    );
    setSelectedApplication((prev) =>
      prev && prev.id === id ? { ...prev, status } : prev
    );

    const patchStatus = async () => {
      try {
        const response = await fetch(apiLinks.retrieve_data, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id,
            form_status: status,
            reviewedBy: adminEmail,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { success?: boolean; message?: FormRow; error?: string }
          | null;

        if (!response.ok || !payload?.success || !payload.message) {
          setApplications(prevApps);
          setSelectedApplication(prevSelected);
          showToast(payload?.error || "Failed to update form status.", "error");
          return;
        }

        syncApplication(mapRowToApplication(payload.message));
        showToast("Application status updated.", "success");
      } catch {
        setApplications(prevApps);
        setSelectedApplication(prevSelected);
        showToast("Failed to update form status.", "error");
      }
    };

    void patchStatus();
  };

  const updateDocumentStatus = (
    applicationId: number,
    documentId: string,
    status: DocumentStatus,
    remark: string
  ) => {
    const prevApps = applications;
    const prevSelected = selectedApplication;

    const patchDocLocal = (docs: DocumentItem[]) =>
      docs.map((doc) => (doc.id === documentId ? { ...doc, status, remark } : doc));

    setApplications((prev) =>
      prev.map((item) =>
        item.id === applicationId ? { ...item, documents: patchDocLocal(item.documents) } : item
      )
    );
    setSelectedApplication((prev) =>
      prev && prev.id === applicationId
        ? { ...prev, documents: patchDocLocal(prev.documents) }
        : prev
    );

    const patchDocument = async () => {
      try {
        const response = await fetch(apiLinks.retrieve_data, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: applicationId,
            documentId,
            documentStatus: status,
            remark,
            reviewedBy: adminEmail,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { success?: boolean; message?: FormRow; error?: string }
          | null;

        if (!response.ok || !payload?.success || !payload.message) {
          setApplications(prevApps);
          setSelectedApplication(prevSelected);
          showToast(payload?.error || "Failed to update document status.", "error");
          return;
        }

        syncApplication(mapRowToApplication(payload.message));
      } catch {
        setApplications(prevApps);
        setSelectedApplication(prevSelected);
        showToast("Failed to update document status.", "error");
      }
    };

    void patchDocument();
  };

  const bulkUpdateDocumentStatus = (
    applicationId: number,
    documentIds: string[],
    status: DocumentStatus
  ) => {
    if (documentIds.length === 0) return;

    const prevApps = applications;
    const prevSelected = selectedApplication;
    const idSet = new Set(documentIds);

    const patchDocsLocal = (docs: DocumentItem[]) =>
      docs.map((doc) => (idSet.has(doc.id) ? { ...doc, status } : doc));

    setApplications((prev) =>
      prev.map((item) =>
        item.id === applicationId ? { ...item, documents: patchDocsLocal(item.documents) } : item
      )
    );
    setSelectedApplication((prev) =>
      prev && prev.id === applicationId
        ? { ...prev, documents: patchDocsLocal(prev.documents) }
        : prev
    );

    const patchBulkDocuments = async () => {
      try {
        const response = await fetch(apiLinks.retrieve_data, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: applicationId,
            documentIds,
            documentStatus: status,
            reviewedBy: adminEmail,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { success?: boolean; message?: FormRow; error?: string }
          | null;

        if (!response.ok || !payload?.success || !payload.message) {
          setApplications(prevApps);
          setSelectedApplication(prevSelected);
          showToast(payload?.error || "Failed to update selected documents.", "error");
          return;
        }

        syncApplication(mapRowToApplication(payload.message));
        setSelectedDocIds([]);
        showToast(
          `${documentIds.length} document${documentIds.length > 1 ? "s" : ""} marked as ${status}.`,
          "success"
        );
      } catch {
        setApplications(prevApps);
        setSelectedApplication(prevSelected);
        showToast("Failed to update selected documents.", "error");
      }
    };

    void patchBulkDocuments();
  };

  const updateDocumentRemark = (
    applicationId: number,
    documentId: string,
    remark: string
  ) => {
    setApplications((prev) =>
      prev.map((item) =>
        item.id === applicationId
          ? {
              ...item,
              documents: item.documents.map((doc) =>
                doc.id === documentId ? { ...doc, remark } : doc
              ),
            }
          : item
      )
    );

    setSelectedApplication((prev) =>
      prev && prev.id === applicationId
        ? {
            ...prev,
            documents: prev.documents.map((doc) =>
              doc.id === documentId ? { ...doc, remark } : doc
            ),
          }
        : prev
    );
  };

  const saveDocumentRemark = (
    applicationId: number,
    documentId: string,
    remark: string
  ) => {
    const patchRemark = async () => {
      const remarkKey = `${applicationId}-${documentId}`;
      setSavingRemark(remarkKey);

      try {
        const response = await fetch(apiLinks.retrieve_data, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            id: applicationId,
            documentId,
            remark,
            reviewedBy: adminEmail,
          }),
        });

        const payload = (await response.json().catch(() => null)) as
          | { success?: boolean; message?: FormRow; error?: string }
          | null;

        if (!response.ok || !payload?.success || !payload.message) {
          const errorMsg = payload?.error || "Failed to save remark.";
          console.error("Remark save error:", errorMsg);
          showToast(errorMsg, "error");
          setSavingRemark(null);
          return;
        }

        syncApplication(mapRowToApplication(payload.message));
        showToast("Remark saved successfully!", "success");
        setSavingRemark(null);
      } catch (err) {
        const errorMsg = err instanceof Error ? err.message : "Unknown error";
        console.error("Remark save exception:", errorMsg);
        showToast(`Error saving remark: ${errorMsg}`, "error");
        setSavingRemark(null);
      }
    };

    void patchRemark();
  };

  const deleteApplication = (id: number) => {
    updateApplicationStatus(id, "Delete");
  };

  const requestApplicationStatusChange = (
    item: ApplicationRecord,
    status: FormStatus,
  ) => {
    const actionLabel = status === "Approve" ? "Yes" : status === "Reject" ? "Yes" : status === "Under Review" ? "Restore" : status === "On Hold" ? "Hold" : status === "Defer" ? "Defer" : "Update";
    const actionVerb = status === "Approve" ? "accept" : status === "Reject" ? "reject" : status === "Under Review" ? "restore" : status === "On Hold" ? "hold" : status === "Defer" ? "defer" : "update";

    openConfirmation({
      title: `${actionLabel} Application`,
      message: `Are you sure you want to bulk ${actionVerb} the application of ${item.applicant}?`,
      confirmLabel: actionLabel,
      cancelLabel: "Cancel",
      execute: () => updateApplicationStatus(item.id, status),
    });
  };

  const requestApplicationDelete = (item: ApplicationRecord) => {
    openConfirmation({
      title: "Delete Application",
      message: `Are you sure you want to delete the application for ${item.applicant}?`,
      confirmLabel: "Delete",
      cancelLabel: "Cancel",
      execute: () => deleteApplication(item.id),
    });
  };

  const requestDocumentStatusChange = (
    applicationId: number,
    applicantName: string,
    document: DocumentItem,
    status: DocumentStatus,
  ) => {
    const verb = status === "Verified" ? "verify" : "mark as needs revision";
    const label = status === "Verified" ? "Verify" : "Needs Revision";
    openConfirmation({
      title: `${label} Document`,
      message: `Are you sure you want to ${verb} the document "${document.label}" for ${applicantName}?`,
      confirmLabel: label,
      cancelLabel: "Cancel",
      execute: () => updateDocumentStatus(applicationId, document.id, status, document.remark),
    });
  };

  const requestBulkDocumentStatusChange = (
    application: ApplicationRecord,
    documentIds: string[],
    status: DocumentStatus
  ) => {
    if (documentIds.length === 0) return;
    const verb = status === "Verified" ? "verify" : "mark as needs revision";
    const label = status === "Verified" ? "Verify" : "Needs Revision";
    openConfirmation({
      title: `Bulk ${label} Documents`,
      message: `Are you sure you want to ${verb} ${documentIds.length} selected document${documentIds.length > 1 ? "s" : ""} for ${application.applicant}?`,
      confirmLabel: label,
      cancelLabel: "Cancel",
      execute: () => bulkUpdateDocumentStatus(application.id, documentIds, status),
    });
  };

  const toggleDocSelection = (docId: string) => {
    setSelectedDocIds((prev) =>
      prev.includes(docId) ? prev.filter((id) => id !== docId) : [...prev, docId]
    );
  };

  const isGraduate = (email?: string) =>
    email ? graduateEmails.has(String(email).trim().toLowerCase()) : false;

  const requestMarkGraduate = (item: ApplicationRecord) => {
    const year = graduationYear.trim();
    if (!year) {
      showToast("Please enter the graduation year.", "error");
      return;
    }
    openConfirmation({
      title: "Mark as Graduate",
      message: `Are you sure you want to mark ${item.applicant} as a graduate for the academic year ${year}?`,
      confirmLabel: "Mark as Graduate",
      cancelLabel: "Cancel",
      execute: () => void markGraduate(item, year),
    });
  };

  const markGraduate = async (item: ApplicationRecord, year: string) => {
    setMarkingGraduate(true);
    try {
      const result = await Fetch_to("/services/supabase/alumni_profiles/graduate", {
        email: item.email,
        full_name: item.applicant,
        program: item.program,
        graduation_year: year,
      });
      if (result.success) {
        setGraduateEmails((prev) => {
          const next = new Set(prev);
          next.add(String(item.email).trim().toLowerCase());
          return next;
        });
        showToast("Marked as graduate successfully.", "success");
      } else {
        showToast(result.message || "Failed to mark as graduate.", "error");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      showToast(`Error marking as graduate: ${message}`, "error");
    } finally {
      setMarkingGraduate(false);
    }
  };

  return (
    <main className="min-h-screen bg-section-warm">
      <div className="p-4 sm:p-6 mx-auto max-w-7xl space-y-6">
        {/* Page Header */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Applications</p>
          <h1 className="mt-1.5 text-2xl font-bold text-slate-900 font-display tracking-[-0.02em]">Review Applications</h1>
          <p className="mt-1 text-sm text-slate-600">Open a record to verify, reject, and remark each uploaded document.</p>
        </div>

        {/* Search & Filters */}
        <Reveal>
        <search aria-label="Filter applications" className="block rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30 sm:p-5">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
            <div className="flex items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 min-h-11 flex-1 ring-1 ring-transparent focus-within:ring-2 focus-within:ring-blue-500/30 focus-within:border-blue-500 transition-all">
              <Search className="text-slate-500 shrink-0" size={18} aria-hidden="true" />
              <label htmlFor="admin-review-search" className="sr-only">Search applicant</label>
              <input
                id="admin-review-search"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search applicant..."
                className="w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500"
              />
            </div>
            <div className="lg:w-64">
              <Combobox
                label="Filter by program"
                options={programOptions.filter((p) => p !== "All Programs")}
                value={programFilter === "All Programs" ? "" : programFilter}
                onChange={(next) => setProgramFilter(next || "All Programs")}
                placeholder="All Programs"
                emptyOptionLabel="All Programs"
              />
            </div>
            <div>
              <label htmlFor="admin-review-status" className="sr-only">Filter by status</label>
              <select
                id="admin-review-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 outline-none focus:ring-2 focus:ring-blue-500/30"
              >
                <option value="All Status">All Status</option>
                <option value="Under Review">Under Review</option>
                <option value="Approve">Approve</option>
                <option value="Reject">Reject</option>
                <option value="Delete">Delete</option>
              </select>
            </div>
            <div>
              <label htmlFor="admin-review-date" className="sr-only">Filter by date</label>
              <input
                id="admin-review-date"
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="w-full min-h-11 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 tabular-nums outline-none sm:w-auto"
              />
            </div>
            <button
              type="button"
              onClick={downloadPdf}
              className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 transition-colors sm:w-auto"
            >
              Download PDF
            </button>
          </div>
        </search>
        </Reveal>

        <Reveal>
        <section className="space-y-4 md:hidden">
          {loading ? (
            <div className="space-y-4">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30">
                  <Skeleton className="h-5 w-3/4 mb-3" />
                  <Skeleton className="h-4 w-1/2 mb-2" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ))}
            </div>
          ) : null}
          {!loading && error ? (
            <div className="rounded-3xl bg-red-50 p-4 text-sm font-medium text-red-700 ring-1 ring-red-200">
              {error}
            </div>
          ) : null}
          {!loading && !error && filteredApplications.length === 0 ? (
            <div className="rounded-3xl bg-white p-6 text-sm text-slate-500 shadow-sm ring-1 ring-slate-200/30">
              No applications found.
            </div>
          ) : null}
          {filteredApplications.map((item) => (
            <article
              key={item.id}
              className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="truncate font-semibold text-slate-900">
                    {item.applicant}
                  </p>
                  <p className="mt-1 break-all text-sm text-slate-500">
                    {item.email}
                  </p>
                </div>
                <StatusPill status={item.status} />
              </div>

              <div className="mt-4 grid gap-3 text-sm text-slate-700">
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">
                    Program
                  </p>
                  <p className="mt-1">{item.program}</p>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-600">
                      Date
                    </p>
                    <p className="mt-1 tabular-nums">{item.date}</p>
                  </div>
                  <div>
                    <p className="text-xs uppercase tracking-wide text-slate-600">
                      Documents
                    </p>
                    <p className="mt-1 text-sm text-slate-700 tabular-nums">
                      {item.documents.filter(d => d.fileUrl).length} out of {item.documents.length} submitted
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-4">
                <ApplicationActions
                  onView={() => { setSelectedApplication(item); setSelectedDocIds([]); setGraduationYear(""); }}
                  onAccept={() => requestApplicationStatusChange(item, "Approve")}
                  onOnHold={() => requestApplicationStatusChange(item, "On Hold")}
                  onDelete={() => requestApplicationDelete(item)}
                  onRestore={() => requestApplicationStatusChange(item, "Under Review")}
                  currentStatus={item.status}
                  isDeleted={item.status === "Delete"}
                  hasRejectedDocs={item.documents.some((doc) => doc.status === "Needs Revision")}
                />
              </div>
            </article>
          ))}
        </section>
        </Reveal>

        <Reveal>
        <section className="hidden overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/30 md:block">
          {loading ? (
            <div className="p-6 space-y-5">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex gap-6">
                  <Skeleton className="h-5 w-44" />
                  <Skeleton className="h-5 w-60" />
                  <Skeleton className="h-5 w-36" />
                  <Skeleton className="h-5 w-28" />
                  <Skeleton className="h-5 w-20 ml-auto" />
                </div>
              ))}
            </div>
          ) : null}
          {!loading && error ? (
            <div className="p-4 text-sm font-medium text-red-700">{error}</div>
          ) : null}
          <div
            className="table-scroll-region max-h-[38rem] overflow-y-auto"
            tabIndex={0}
            role="region"
            aria-label="Review applications table"
          >
            <table className="w-full min-w-245 text-left">
              <caption className="sr-only">Submitted applications for review</caption>
              <thead className="sticky top-0 z-10 bg-blue-800 text-sm text-white">
                <tr>
                  <th scope="col" className="px-6 py-4 font-semibold">Applicant</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Program</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Date</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Status</th>
                  <th scope="col" className="px-6 py-4 font-semibold">Documents</th>
                  <th scope="col" className="px-6 py-4 font-semibold">
                    <span className="sr-only">Actions</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {filteredApplications.map((item) => (
                  <tr key={item.id} className="border-t border-slate-100 hover:bg-blue-50/40 transition-colors">
                    <td className="px-6 py-5">
                      <div>
                        <p className="font-semibold text-slate-900">{item.applicant}</p>
                        <p className="text-sm text-slate-600">{item.email}</p>
                      </div>
                    </td>
                    <td className="px-6 py-5 text-sm text-slate-700">{item.program}</td>
                    <td className="px-6 py-5 text-sm text-slate-700 tabular-nums whitespace-nowrap">{item.date}</td>
                    <td className="px-6 py-5">
                      <StatusPill status={item.status} />
                    </td>
                    <td className="px-6 py-5">
                      <p className="text-sm text-slate-700 tabular-nums">
                        {item.documents.filter((doc) => doc.fileUrl).length} out of {item.documents.length} submitted
                      </p>
                    </td>
                    <td className="px-6 py-5">
                      <ApplicationActions
                        onView={() => { setSelectedApplication(item); setSelectedDocIds([]); setGraduationYear(""); }}
                        onAccept={() => requestApplicationStatusChange(item, "Approve")}
                        onOnHold={() => requestApplicationStatusChange(item, "On Hold")}
                        onDelete={() => requestApplicationDelete(item)}
                        onRestore={() => requestApplicationStatusChange(item, "Under Review")}
                        currentStatus={item.status}
                        isDeleted={item.status === "Delete"}
                        hasRejectedDocs={item.documents.some((doc) => doc.status === "Needs Revision")}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        </Reveal>

        <Modal
          open={Boolean(selectedApplication)}
          onClose={() => { setSelectedApplication(null); setSelectedDocIds([]); }}
          variant="sheet"
          size="xl"
          labelledBy="admin-app-review-title"
          className="h-dvh sm:h-[92dvh] flex flex-col"
        >
          {selectedApplication && (
            <div className="flex flex-col h-full bg-white">
              <div className="shrink-0 flex items-center justify-between border-b border-slate-200 px-6 py-4 bg-white">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Application Review</p>
                  <h2 id="admin-app-review-title" className="text-xl font-bold text-slate-900">{selectedApplication.applicant}</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedApplication(null)}
                  className="icon-hit-target rounded-full p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  aria-label="Close application review"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto">
                <div className="grid gap-6 p-4 sm:p-6 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
                  <aside className="space-y-6">
                    <section className="rounded-2xl bg-slate-50 p-5">
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                        Applicant Details
                      </h3>
                      <div className="mt-4 space-y-3 text-sm">
                        <DetailRow label="Applicant" value={selectedApplication.applicant} />
                        <DetailRow label="Email" value={selectedApplication.email} />
                        <DetailRow label="Program" value={selectedApplication.program} />
                        <DetailRow label="Date" value={selectedApplication.date} />
                        <DetailRow label="Business Owner" value={selectedApplication.businessOwner} />
                        <DetailRow label="Business Name" value={selectedApplication.businessName || "-"} />
                        <DetailRow label="Civil Status" value={selectedApplication.civilStatus} />
                      </div>
                    </section>

                    <section className="rounded-2xl bg-slate-50 p-5">
                      <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-700">
                        Graduation
                      </h3>
                      {isGraduate(selectedApplication.email) ? (
                        <div className="mt-4 flex items-center gap-2 text-sm font-medium text-emerald-700 bg-emerald-50 rounded-xl px-4 py-3">
                          <span className="text-emerald-600" aria-hidden="true">&#10003;</span>
                          Marked as Graduate
                        </div>
                      ) : selectedApplication.status !== "Approve" ? (
                        <p className="mt-4 text-sm text-slate-600 bg-white rounded-xl px-4 py-3 ring-1 ring-slate-200/40 max-w-prose">
                          This application must be approved before the applicant can be marked as a graduate.
                        </p>
                      ) : (
                        <div className="mt-4 flex flex-col gap-3">
                          <label htmlFor="admin-grad-year" className="sr-only">Graduation academic year</label>
                          <input
                            id="admin-grad-year"
                            type="text"
                            value={graduationYear}
                            onChange={(e) => setGraduationYear(e.target.value)}
                            placeholder="Academic year (e.g. 2024-2025)"
                            className="w-full min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm text-slate-900 tabular-nums outline-none focus:border-blue-700 focus:ring-2 focus:ring-blue-500/30"
                          />
                          <button
                            type="button"
                            onClick={() => requestMarkGraduate(selectedApplication)}
                            disabled={markingGraduate}
                            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 transition disabled:opacity-60"
                          >
                            {markingGraduate ? "Marking..." : "Mark as Graduate"}
                          </button>
                        </div>
                      )}
                    </section>

                  </aside>

                  <section className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-lg font-semibold text-slate-900">
                          Documents
                        </h3>
                        <p className="text-sm text-slate-600">
                          Verify, request revisions, and add remarks per document.
                        </p>
                      </div>
                      <StatusPill status={selectedApplication.status} />
                    </div>

                    {selectedApplication.status !== "Approve" &&
                    selectedApplication.status !== "Reject" ? (
                      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                        <div className="flex items-center gap-3">
                          <label className="inline-flex items-center gap-2 text-sm font-medium text-slate-700 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={
                                selectedApplication.documents.length > 0 &&
                                selectedDocIds.length === selectedApplication.documents.length
                              }
                              onChange={() => {
                                if (selectedDocIds.length === selectedApplication.documents.length) {
                                  setSelectedDocIds([]);
                                } else {
                                  setSelectedDocIds(selectedApplication.documents.map((d) => d.id));
                                }
                              }}
                              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                            />
                            Select All
                          </label>
                          <span className="text-xs font-medium text-slate-600 tabular-nums">
                            {selectedDocIds.length} selected
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled={selectedDocIds.length === 0}
                            onClick={() =>
                              requestBulkDocumentStatusChange(
                                selectedApplication,
                                selectedDocIds,
                                "Verified"
                              )
                            }
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Check size={14} aria-hidden="true" />
                            Verify Selected
                          </button>
                          <button
                            type="button"
                            disabled={selectedDocIds.length === 0}
                            onClick={() =>
                              requestBulkDocumentStatusChange(
                                selectedApplication,
                                selectedDocIds,
                                "Needs Revision"
                              )
                            }
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-amber-500 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-600 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
                          >
                            <Clock size={14} aria-hidden="true" />
                            Needs Revision Selected
                          </button>
                        </div>
                      </div>
                    ) : null}

                    <div className="grid gap-4 md:grid-cols-2">
                      {selectedApplication.documents.map((document) => (
                        <DocumentCard
                          key={document.id}
                          document={document}
                          selected={selectedDocIds.includes(document.id)}
                          onSelectToggle={() => toggleDocSelection(document.id)}
                          onStatusChange={(status) =>
                            requestDocumentStatusChange(
                              selectedApplication.id,
                              selectedApplication.applicant,
                              document,
                              status,
                            )
                          }
                          onRemarkChange={(remark) =>
                            updateDocumentRemark(
                              selectedApplication.id,
                              document.id,
                              remark
                            )
                          }
                          onRemarkSave={(remark) =>
                            openConfirmation({
                              title: "Send Remark",
                              message: `Are you sure you want to send this remark for the document "${document.label}"?`,
                              confirmLabel: "Send",
                              cancelLabel: "Cancel",
                              execute: () =>
                                saveDocumentRemark(
                                  selectedApplication.id,
                                  document.id,
                                  remark,
                                ),
                            })
                          }
                          isSaving={savingRemark === `${selectedApplication.id}-${document.id}`}
                          disabled={
                            selectedApplication.status === "Approve" ||
                            selectedApplication.status === "Reject"
                          }
                        />
                      ))}
                    </div>
                  </section>
                </div>
              </div>
            </div>
          )}
        </Modal>

        <Modal open={Boolean(pendingAction)} onClose={closeConfirmation} size="sm" labelledBy="admin-app-confirm-title">
          {pendingAction && (
            <div className="p-6">
              <h3 id="admin-app-confirm-title" className="text-lg font-semibold text-slate-900">{pendingAction.title}</h3>
              <p className="mt-2 text-sm text-slate-600 max-w-prose">{pendingAction.message}</p>

              <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeConfirmation}
                  className="min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {pendingAction.cancelLabel}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pendingAction.execute();
                    closeConfirmation();
                  }}
                  className="min-h-11 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700"
                >
                  {pendingAction.confirmLabel}
                </button>
              </div>
            </div>
          )}
        </Modal>
      </div>
      <ToastBanner toast={toast} position="bottom-right" onDismiss={() => setToast(null)} />
    </main>
  );
}

function DetailRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl bg-white px-4 py-3 ring-1 ring-slate-200/30">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 font-medium text-slate-900">{value}</p>
    </div>
  );
}
