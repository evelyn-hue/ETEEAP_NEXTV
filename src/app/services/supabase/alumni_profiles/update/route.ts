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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const VALID_INPUT_STATUSES = new Set<string>([
  ...VERIFICATION_STATUSES,
  "pending",
  "approved",
  "revision",
]);

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;

    const body = await req.json().catch(() => ({}));
    const { id, is_graduate, verification_status, admin_remarks, remarks } =
      body;

    if (!id || !UUID_REGEX.test(String(id).trim())) {
      return NextResponse.json(
        { success: false, error: "Valid profile ID is required" },
        { status: 400 }
      );
    }

    const updates: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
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
    const cleanRemarks =
      resolvedRemarks === undefined || resolvedRemarks === null
        ? null
        : String(resolvedRemarks).trim() || null;

    if (nextStatus === "needs_revision" && !cleanRemarks) {
      return NextResponse.json(
        { success: false, error: "Admin remarks are required when requesting revisions" },
        { status: 400 }
      );
    }

    if (resolvedRemarks !== undefined) {
      updates.admin_remarks = cleanRemarks;
    }

    if (Object.keys(updates).length <= 1) {
      return NextResponse.json(
        { success: false, error: "No fields to update" },
        { status: 400 }
      );
    }

    const cleanId = String(id).trim();
    let { data, error } = await supabaseServer
      .from("alumni_profiles")
      .update(updates)
      .eq("id", cleanId)
      .select();

    if (error && isMissingColumnError(error)) {
      const fallbackUpdates: Record<string, unknown> = { ...updates };
      delete fallbackUpdates.updated_at;
      if ("admin_remarks" in fallbackUpdates) {
        delete fallbackUpdates.admin_remarks;
        if (cleanRemarks !== null) {
          fallbackUpdates.remarks = cleanRemarks;
        }
      }
      let retry = await supabaseServer
        .from("alumni_profiles")
        .update(fallbackUpdates)
        .eq("id", cleanId)
        .select();

      if (retry.error && isMissingColumnError(retry.error)) {
        delete fallbackUpdates.remarks;
        retry = await supabaseServer
          .from("alumni_profiles")
          .update(fallbackUpdates)
          .eq("id", cleanId)
          .select();
      }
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

    if (!data || data.length === 0) {
      return NextResponse.json(
        { success: false, error: "Alumni profile not found" },
        { status: 404 }
      );
    }

    // Notify user via email and activity log if status was updated
    if (data[0].email && nextStatus) {
      const statusMeta = VERIFICATION_STATUS_META[nextStatus];
      const remarkText = cleanRemarks ? ` Remark: ${cleanRemarks}` : "";

      sendStatusEmail(
        data[0].email,
        escapeHtml(String(data[0].full_name || "Alumni Member")),
        statusMeta.label,
        escapeHtml(`Your alumni profile status was updated to ${statusMeta.label}.${remarkText}`)
      ).catch((err) =>
        console.error("Failed to send alumni status email:", err)
      );

      await supabaseServer.from("act_logs").insert([{
        user: data[0].email,
        actions: `${statusMeta.label} Alumni`,
        details: `Your alumni profile status was updated to ${statusMeta.label}.${remarkText}`,
      }]).then(() => undefined, () => undefined);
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
