import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { sendStatusEmail } from "@/lib/resend";
import { requireAuth, isAdminUser } from "@/lib/auth";
import {
  ALL_DOCUMENTS,
  DOCUMENT_KEY_TO_LABEL,
  getRequiredDocumentKeys,
} from "@/lib/documents";

type FormStatus =
  | "Under Review"
  | "Reject"
  | "Approve"
  | "On Hold"
  | "Defer"
  | "Draft"
  | "Delete";

type DocumentApprovalStatus = "Pending" | "Verified" | "Needs Revision";

function normalizeDocumentStatus(status: unknown): DocumentApprovalStatus {
  const normalized = String(status ?? "").trim().toLowerCase();
  if (normalized === "verified") return "Verified";
  if (normalized === "needs revision" || normalized === "rejected") return "Needs Revision";
  return "Pending";
}

type ApprovalEntry = {
  documentId: string;
  status: DocumentApprovalStatus;
  remark?: string;
  reviewedBy?: string;
  reviewedAt: string;
};

async function insertActivityLog(userEmail: string, actions: string, details: string) {
  if (!userEmail) return;

  const { error } = await supabaseServer.from("act_logs").insert([
    {
      user: userEmail,
      actions,
      details,
    },
  ]);

  if (error) {
    console.error("Activity log insert failed:", error.message);
  }
}

function documentKeyToLabel(key: string) {
  return DOCUMENT_KEY_TO_LABEL[key] ?? key;
}

function parseApprovals(value: unknown): ApprovalEntry[] {
  if (!Array.isArray(value)) return [];
  const approvals: ApprovalEntry[] = [];

  for (const item of value) {
    if (!item || typeof item !== "object") continue;

    const obj = item as Record<string, unknown>;
    const documentId = String(obj.documentId ?? "").trim();
    const status = normalizeDocumentStatus(obj.status);
    if (!documentId) continue;

    approvals.push({
      documentId,
      status,
      remark: obj.remark ? String(obj.remark) : "",
      reviewedBy: obj.reviewedBy ? String(obj.reviewedBy) : "",
      reviewedAt: obj.reviewedAt ? String(obj.reviewedAt) : new Date().toISOString(),
    });
  }

  return approvals;
}

function resolveNextStatus(inputStatus: unknown, fallback: string): FormStatus {
  const value = String(inputStatus ?? "").trim();
  if (value === "Under Review") return "Under Review";
  if (value === "Reject") return "Reject";
  if (value === "Approve") return "Approve";
  if (value === "On Hold") return "On Hold";
  if (value === "Defer") return "Defer";
  if (value === "Draft") return "Draft";
  if (value === "Delete") return "Delete";

  if (fallback === "Under Review") return "Under Review";
  if (fallback === "Reject") return "Reject";
  if (fallback === "Approve") return "Approve";
  if (fallback === "On Hold") return "On Hold";
  if (fallback === "Defer") return "Defer";
  if (fallback === "Delete") return "Delete";
  return "Draft";
}

async function getApplicantMeta(email?: string | null): Promise<{ civil_status: string; sex: string }> {
  const normalizedEmail = String(email ?? "").trim().toLowerCase();
  if (!normalizedEmail) return { civil_status: "", sex: "" };

  const { data, error } = await supabaseServer
    .from("auth")
    .select("civil_status, sex")
    .eq("email", normalizedEmail)
    .maybeSingle();

  if (error) {
    console.error("Failed to fetch applicant metadata:", error.message);
    return { civil_status: "", sex: "" };
  }

  return {
    civil_status: String(data?.civil_status ?? ""),
    sex: String(data?.sex ?? ""),
  };
}

export async function POST(params: NextRequest) {
  try {
    const authResult = await requireAuth(params);
    if (!authResult.ok) return authResult.response;

    const caller = authResult.user;
    const isCallerAdmin = isAdminUser(caller);

    const body = await params.json().catch(() => ({}));
    const { email, page = 1, limit = 10 } = body;

    const currentPage = Math.max(Number(page) || 1, 1);
    const pageLimit = Math.max(Number(limit) || 10, 1);
    const from = (currentPage - 1) * pageLimit;
    const to = from + pageLimit - 1;

    let query = supabaseServer
      .from("form")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (!isCallerAdmin) {
      // Non-admins can strictly only view their own form
      query = query.eq("email", caller.email);
    } else if (email && email.trim() !== "" && email.trim().toLowerCase() !== caller.email.toLowerCase()) {
      // Admin filtered by a specific applicant
      query = query.eq("email", email.trim().toLowerCase());
    }

    query = query.range(from, to);

    const { data, error, count } = await query;

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const statusOrder: Record<string, number> = {
      "Under Review": 0,
      "under review": 0,
      "On Hold": 1,
      "on hold": 1,
      Defer: 2,
      defer: 2,
      Reject: 3,
      reject: 3,
      Approve: 4,
      approve: 4,
      Draft: 5,
      draft: 5,
      Delete: 6,
      delete: 6,
    };

    const enrichedData = (
      await Promise.all(
        (data ?? []).map(async (row) => {
          const meta = await getApplicantMeta(row.email);
          return {
            ...row,
            civil_status: meta.civil_status,
            sex: meta.sex,
          };
        })
      )
    ).sort((a, b) => {
      const orderA = statusOrder[String(a.form_status ?? "")] ?? 99;
      const orderB = statusOrder[String(b.form_status ?? "")] ?? 99;
      return orderA - orderB;
    });

    return NextResponse.json(
      {
        success: true,
        message: enrichedData,
        pagination: {
          page: currentPage,
          limit: pageLimit,
          total: count ?? 0,
          totalPages: Math.max(Math.ceil((count ?? 0) / pageLimit), 1),
        },
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Internal Server Error in retrieve_data POST:", error);
    return NextResponse.json(
      { success: false, error: "Something went wrong retrieving applications" },
      { status: 500 }
    );
  }
}

export async function PATCH(params: NextRequest) {
  try {
    const authResult = await requireAuth(params);
    if (!authResult.ok) return authResult.response;

    const caller = authResult.user;
    const isCallerAdmin = isAdminUser(caller);
    const reviewingAdmin = caller.email;

    const body = await params.json().catch(() => ({}));
    const { id, form_status, documentId, documentIds, documentStatus, remark } = body;

    const rowId = Number(id);
    if (!rowId) {
      return NextResponse.json({ success: false, error: "Invalid form id" }, { status: 400 });
    }

    const { data: rawRow, error: readError } = await supabaseServer
      .from("form")
      .select("*")
      .eq("id", rowId)
      .single();

    if (readError || !rawRow) {
      return NextResponse.json(
        { success: false, error: readError?.message || "Form not found" },
        { status: 404 }
      );
    }

    const currentRow = rawRow as Record<string, unknown>;

    // Security check: non-admins can only revert their own application to Draft
    if (!isCallerAdmin) {
      if (String(currentRow.email).toLowerCase() !== caller.email.toLowerCase()) {
        return NextResponse.json(
          { success: false, error: "Access denied" },
          { status: 403 }
        );
      }
      const requested = String(form_status ?? "").toLowerCase().trim();
      if (requested !== "draft" || documentId || (Array.isArray(documentIds) && documentIds.length > 0) || documentStatus || remark) {
        return NextResponse.json(
          { success: false, error: "Applicants can only revert their application to Draft" },
          { status: 403 }
        );
      }
    }

    const approvals = parseApprovals(currentRow.forms_approvals);

    if (Array.isArray(documentIds) && documentIds.length > 0) {
      const targetDocIds = Array.from(
        new Set(documentIds.map((item) => String(item ?? "").trim()).filter(Boolean))
      );
      const bulkStatus = normalizeDocumentStatus(documentStatus);
      const nowIso = new Date().toISOString();

      for (const targetDocId of targetDocIds) {
        const existingIndex = approvals.findIndex((entry) => entry.documentId === targetDocId);
        const existingEntry = existingIndex >= 0 ? approvals[existingIndex] : undefined;
        const nextEntry: ApprovalEntry = {
          documentId: targetDocId,
          status: bulkStatus,
          remark: remark !== undefined ? String(remark ?? "") : (existingEntry?.remark ?? ""),
          reviewedBy: reviewingAdmin,
          reviewedAt: nowIso,
        };

        if (existingIndex >= 0) {
          approvals[existingIndex] = nextEntry;
        } else {
          approvals.push(nextEntry);
        }
      }

      if (targetDocIds.length > 0) {
        const docLabels = targetDocIds.map(documentKeyToLabel).join(", ");
        const actionLabel =
          bulkStatus === "Verified"
            ? "Verify Document"
            : bulkStatus === "Needs Revision"
            ? "Needs Revision Document"
            : "Update Document";

        await insertActivityLog(
          reviewingAdmin,
          actionLabel,
          `Form #${rowId} (${String(currentRow.applicantName ?? currentRow.email ?? "Unknown")}) selected documents (${docLabels}) marked as ${bulkStatus}`
        );

        if (currentRow.email) {
          await insertActivityLog(
            String(currentRow.email),
            actionLabel,
            `Selected documents (${docLabels}) were marked as ${bulkStatus} by ${reviewingAdmin.split("@")[0]}.`
          );
        }
      }
    } else if (documentId) {
      const targetDocId = String(documentId).trim();
      const existingIndex = approvals.findIndex((entry) => entry.documentId === targetDocId);
      const existingEntry = existingIndex >= 0 ? approvals[existingIndex] : undefined;
      const nextStatusForDoc: DocumentApprovalStatus =
        documentStatus !== undefined
          ? normalizeDocumentStatus(documentStatus)
          : (existingEntry?.status ?? "Pending");

      const nextEntry: ApprovalEntry = {
        documentId: targetDocId,
        status: nextStatusForDoc,
        remark: remark !== undefined ? String(remark ?? "") : (existingEntry?.remark ?? ""),
        reviewedBy: reviewingAdmin,
        reviewedAt: new Date().toISOString(),
      };

      if (existingIndex >= 0) {
        approvals[existingIndex] = nextEntry;
      } else {
        approvals.push(nextEntry);
      }

      const actionLabel =
        nextEntry.status === "Verified"
          ? "Verify Document"
          : nextEntry.status === "Needs Revision"
          ? "Needs Revision Document"
          : "Update Document";

      await insertActivityLog(
        reviewingAdmin,
        actionLabel,
        `Form #${rowId} (${String(currentRow.applicantName ?? currentRow.email ?? "Unknown")}) ${documentKeyToLabel(nextEntry.documentId)} marked as ${nextEntry.status}${nextEntry.remark ? `. Remark: ${nextEntry.remark}` : ""}`
      );

      if (currentRow.email) {
        await insertActivityLog(
          String(currentRow.email),
          actionLabel,
          `Your ${documentKeyToLabel(nextEntry.documentId)} was marked as ${nextEntry.status} by ${reviewingAdmin.split("@")[0]}${nextEntry.remark ? `. Remark: ${nextEntry.remark}` : ""}`
        );
      }

      if (currentRow.email && currentRow.applicantName && nextEntry.remark) {
        try {
          await sendStatusEmail(
            String(currentRow.email),
            String(currentRow.applicantName),
            nextEntry.status === "Needs Revision" ? "On Hold" : nextEntry.status,
            `Document: ${documentKeyToLabel(nextEntry.documentId)}. Remark: ${nextEntry.remark}`
          );
        } catch {
          console.error("Failed to send document remark email to", currentRow.email);
        }
      }
    }

    const normalizedRequestedStatus = String(form_status ?? "").trim().toLowerCase();
    const hasDocumentId = Boolean(documentId);
    const hasDocumentIds = Array.isArray(documentIds) && documentIds.length > 0;

    if (
      (normalizedRequestedStatus === "approve" || normalizedRequestedStatus === "approved") &&
      !hasDocumentId &&
      !hasDocumentIds
    ) {
      if (approvals.some((entry) => entry.status === "Needs Revision")) {
        return NextResponse.json(
          { success: false, error: "Applicant must fix remarked files before approval" },
          { status: 400 }
        );
      }

      const nowIso = new Date().toISOString();
      for (const doc of ALL_DOCUMENTS) {
        if (!currentRow[doc.key]) continue;
        const existingIndex = approvals.findIndex((entry) => entry.documentId === doc.key);
        const existingEntry = existingIndex >= 0 ? approvals[existingIndex] : undefined;
        const nextEntry: ApprovalEntry = {
          documentId: doc.key,
          status: "Verified",
          remark: existingEntry?.remark ?? "",
          reviewedBy: reviewingAdmin,
          reviewedAt: nowIso,
        };

        if (existingIndex >= 0) {
          approvals[existingIndex] = nextEntry;
        } else {
          approvals.push(nextEntry);
        }
      }
    }

    const approvalMap = new Map(approvals.map((entry) => [entry.documentId, entry.status]));
    const applicantMeta = await getApplicantMeta(
      currentRow.email ? String(currentRow.email) : null
    );
    const civilStatus = applicantMeta.civil_status;
    const isMarried = civilStatus.toLowerCase() === "married";
    const isBusinessOwner =
      String(currentRow.isBusinessOwner ?? "").toLowerCase() === "yes" ||
      Boolean(currentRow.businessRegistration);

    const requiredKeys = getRequiredDocumentKeys({ isMarried, isBusinessOwner });

    const allRequiredVerified = requiredKeys.every((key) => {
      const hasFile = Boolean(currentRow[key]);
      const status = approvalMap.get(key);
      return hasFile && status === "Verified";
    });

    const fallbackStatus = String(currentRow.form_status ?? "Draft");
    const explicitStatus = String(form_status ?? "").trim();
    let nextStatus = resolveNextStatus(form_status, fallbackStatus);

    if (!explicitStatus && allRequiredVerified && nextStatus !== "Delete") {
      nextStatus = "Approve";
    }

    if (nextStatus === "Approve" && approvals.some((entry) => entry.status === "Needs Revision")) {
      return NextResponse.json(
        { success: false, error: "Applicant must fix remarked files before approval" },
        { status: 400 }
      );
    }

    if (String(form_status ?? "").trim() !== "" || allRequiredVerified) {
      const previousStatus = String(currentRow.form_status ?? "Draft").trim();
      const statusAction =
        nextStatus === "Delete"
          ? "Deleted Applicant"
          : previousStatus === "Delete"
          ? "Restored Applicant"
          : nextStatus === "Approve"
          ? "Accepted Applicant"
          : nextStatus === "Reject"
          ? "Rejected Applicant"
          : nextStatus === "On Hold"
          ? "On Hold Applicant"
          : nextStatus === "Defer"
          ? "Defer Applicant"
          : nextStatus === "Under Review"
          ? "Under Review Applicant"
          : "Draft Applicant";

      await insertActivityLog(
        reviewingAdmin,
        statusAction,
        `Form #${rowId} (${String(currentRow.applicantName ?? currentRow.email ?? "Unknown")}) status updated to ${nextStatus}`
      );

      if (currentRow.email) {
        const applicantDetail =
          nextStatus === "On Hold"
            ? "Application On Hold — Your application is currently being reviewed by the administrator. Verification may take 3–7 business days. Please wait while your application is being processed."
            : `Your application status is now ${nextStatus} as processed by ${reviewingAdmin.split("@")[0]}.`;
        await insertActivityLog(String(currentRow.email), statusAction, applicantDetail);
      }

      if (currentRow.email && currentRow.applicantName) {
        try {
          const emailDetails =
            nextStatus === "On Hold"
              ? "Your application is currently being reviewed by the administrator. Verification may take 3–7 business days. Please wait while your application is being processed."
              : `Your application status has been updated to ${nextStatus} by the administrator.`;
          await sendStatusEmail(
            String(currentRow.email),
            String(currentRow.applicantName),
            nextStatus,
            emailDetails
          );
        } catch {
          console.error("Failed to send status email to", currentRow.email);
        }
      }
    }

    const { data: updatedRow, error: updateError } = await supabaseServer
      .from("form")
      .update({
        form_status: nextStatus,
        forms_approvals: approvals,
      })
      .eq("id", rowId)
      .select("*")
      .single();

    if (updateError) {
      return NextResponse.json({ success: false, error: updateError.message }, { status: 500 });
    }

    if (currentRow.email) {
      const applicantStatusForAuth =
        nextStatus === "Reject"
          ? "rejected"
          : nextStatus === "Approve"
          ? "accepted"
          : nextStatus === "Under Review"
          ? "submitted"
          : nextStatus === "On Hold"
          ? "submitted"
          : nextStatus === "Defer"
          ? "submitted"
          : "draft";

      await supabaseServer
        .from("auth")
        .update({ applicant_status: applicantStatusForAuth })
        .eq("email", currentRow.email);
    }

    return NextResponse.json(
      {
        success: true,
        message: { ...updatedRow, civil_status: civilStatus, sex: applicantMeta.sex },
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Something Went Wrong";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
