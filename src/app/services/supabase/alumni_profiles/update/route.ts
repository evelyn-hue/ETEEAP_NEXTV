import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { requireAdmin } from "@/lib/auth";
import { sendStatusEmail } from "@/lib/resend";
import {
  normalizeAlumniProfile,
  normalizeVerificationStatus,
  VERIFICATION_STATUSES,
  VERIFICATION_STATUS_META,
  VerificationStatus,
} from "@/lib/alumni";

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST204" || error.code === "42703") return true;
  const msg = error.message ?? "";
  return /column .* does not exist|Could not find the .* column/i.test(msg);
}

const VALID_INPUT_STATUSES = new Set<string>([
  ...VERIFICATION_STATUSES,
  "pending",
  "approved",
]);

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;

    const body = await req.json().catch(() => ({}));
    const { id, is_graduate, verification_status, admin_remarks, remarks } =
      body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: "ID is required" },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {};
    if (is_graduate !== undefined) {
      updates.is_graduate = Boolean(is_graduate);
    }

    let nextStatus: VerificationStatus | undefined;
    if (verification_status !== undefined) {
      const cleanStatus = String(verification_status).trim().toLowerCase();
      if (!VALID_INPUT_STATUSES.has(cleanStatus)) {
        return NextResponse.json(
          {
            success: false,
            error: `Invalid verification_status. Allowed values: ${VERIFICATION_STATUSES.join(", ")}`,
          },
          { status: 400 }
        );
      }
      nextStatus = normalizeVerificationStatus(cleanStatus);
      updates.verification_status = nextStatus;
    }

    const resolvedRemarks =
      admin_remarks !== undefined ? admin_remarks : remarks;
    if (resolvedRemarks !== undefined) {
      const cleanRemarks =
        resolvedRemarks === null ? null : String(resolvedRemarks);
      updates.admin_remarks = cleanRemarks;
      updates.remarks = cleanRemarks;
    }

    if (Object.keys(updates).length === 0) {
      return NextResponse.json(
        { success: false, error: "No fields to update" },
        { status: 400 }
      );
    }

    let { data, error } = await supabaseServer
      .from("alumni_profiles")
      .update(updates)
      .eq("id", id)
      .select();

    if (error && isMissingColumnError(error)) {
      const fallbackUpdates = { ...updates };
      delete fallbackUpdates.admin_remarks;
      const retry = await supabaseServer
        .from("alumni_profiles")
        .update(fallbackUpdates)
        .eq("id", id)
        .select();
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error("Supabase update error:", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    // Notify user via email if status was updated
    if (data && data.length > 0 && data[0].email && nextStatus) {
      const statusMeta = VERIFICATION_STATUS_META[nextStatus];
      const remarkText =
        typeof resolvedRemarks === "string" && resolvedRemarks.trim()
          ? ` Remark: ${resolvedRemarks.trim()}`
          : "";

      sendStatusEmail(
        data[0].email,
        data[0].full_name || "Alumni Member",
        statusMeta.label,
        `Your alumni profile status was updated to ${statusMeta.label}.${remarkText}`
      ).catch((err) =>
        console.error("Failed to send alumni status email:", err)
      );
    }

    const normalized = (data ?? []).map((row) =>
      normalizeAlumniProfile(row as Record<string, unknown>)
    );

    return NextResponse.json(
      {
        success: true,
        message: "Alumni profile updated successfully",
        data: normalized,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error updating alumni:", message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
