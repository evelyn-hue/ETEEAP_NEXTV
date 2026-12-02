import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import {
  AuthUser,
  isAdminUser,
  requireAdmin,
  verifySession,
} from "@/lib/auth";
import {
  AlumniProfile,
  applyPrivacyFilter,
  normalizeAlumniProfile,
  normalizeVerificationStatus,
  VERIFICATION_STATUSES,
} from "@/lib/alumni";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

async function purgeExpiredTrash(): Promise<void> {
  const cutoffIso = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();
  const { error } = await supabaseServer
    .from("alumni_profiles")
    .delete()
    .not("deleted_at", "is", null)
    .lt("deleted_at", cutoffIso);

  if (error && !isMissingColumnError(error)) {
    console.error("Supabase trash purge error:", error);
  }
}

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST204" || error.code === "42703") return true;
  const msg = error.message ?? "";
  return /column .* does not exist|Could not find the .* column/i.test(msg);
}

function isOwnerOrAdminForProfile(
  profile: AlumniProfile,
  caller: AuthUser | null,
  isAdmin: boolean
): boolean {
  if (isAdmin) return true;
  if (!caller?.email || !profile.email) return false;
  return caller.email.toLowerCase().trim() === profile.email.toLowerCase().trim();
}

async function enrichProfilePicture(
  profile: AlumniProfile
): Promise<AlumniProfile> {
  if (profile.profile_picture || !profile.email) return profile;
  try {
    const { data: authUser } = await supabaseServer
      .from("auth")
      .select("profilePicture")
      .eq("email", profile.email.trim().toLowerCase())
      .limit(1)
      .single();

    if (authUser?.profilePicture) {
      return { ...profile, profile_picture: authUser.profilePicture };
    }
  } catch {
    // Skip enrichment if auth lookup fails
  }
  return profile;
}

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

async function findByIdOrUsername(
  idOrUsername: string
): Promise<{ rows: Record<string, unknown>[]; error: string | null; matchedByUsername?: boolean }> {
  const clean = idOrUsername.trim();

  if (UUID_REGEX.test(clean)) {
    const { data, error } = await supabaseServer
      .from("alumni_profiles")
      .select("*")
      .eq("id", clean)
      .limit(1);

    if (error) return { rows: [], error: error.message };
    if (data && data.length > 0) {
      return { rows: data as Record<string, unknown>[], error: null, matchedByUsername: false };
    }
  }

  const escaped = escapeLikePattern(clean);

  // Try username column first, fallback to nickname if not found or column missing
  const { data: byUsername, error: usernameError } = await supabaseServer
    .from("alumni_profiles")
    .select("*")
    .ilike("username", escaped)
    .order("created_at", { ascending: false })
    .limit(1);

  if (!usernameError && byUsername && byUsername.length > 0) {
    return {
      rows: byUsername as Record<string, unknown>[],
      error: null,
      matchedByUsername: true,
    };
  }

  if (!usernameError || isMissingColumnError(usernameError)) {
    const { data: byNickname, error: nicknameError } = await supabaseServer
      .from("alumni_profiles")
      .select("*")
      .ilike("nickname", escaped)
      .order("created_at", { ascending: false })
      .limit(1);

    if (nicknameError) return { rows: [], error: nicknameError.message };
    return {
      rows: (byNickname ?? []) as Record<string, unknown>[],
      error: null,
      matchedByUsername: true,
    };
  }

  return { rows: [], error: usernameError.message };
}

function isPubliclyVisibleProfile(profile: AlumniProfile): boolean {
  return (
    profile.verification_status === "verified" &&
    profile.visibility !== "private"
  );
}

export async function GET(req: NextRequest) {
  try {
    await purgeExpiredTrash();
    const caller = await verifySession(req);
    const isAdmin = isAdminUser(caller);

    const searchParams = req.nextUrl.searchParams;
    const id = searchParams.get("id");
    const username = searchParams.get("username");
    const email = searchParams.get("email");
    const status = searchParams.get("status");
    const rawLimit = parseInt(searchParams.get("limit") || "50", 10);
    const rawOffset = parseInt(searchParams.get("offset") || "0", 10);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(1, rawLimit), 100) : 50;
    const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;

    // Single profile lookup by id or username
    if (id || username) {
      const target = (id || username || "").trim();
      const { rows, error, matchedByUsername } = await findByIdOrUsername(target);
      if (error) {
        return NextResponse.json(
          { success: false, error },
          { status: 500 }
        );
      }

      if (rows.length === 0 || rows[0].deleted_at) {
        return NextResponse.json(
          { success: false, error: "Alumni profile not found" },
          { status: 404 }
        );
      }

      const normalized = await enrichProfilePicture(
        normalizeAlumniProfile(rows[0])
      );
      const isOwnerOrAdmin = isOwnerOrAdminForProfile(
        normalized,
        caller,
        isAdmin
      );

      const usernameIsPrivate =
        matchedByUsername &&
        normalized.privacy_settings?.username === "private";

      if (!isOwnerOrAdmin && (!isPubliclyVisibleProfile(normalized) || usernameIsPrivate)) {
        return NextResponse.json(
          { success: false, error: "Alumni profile not found" },
          { status: 404 }
        );
      }

      const filtered = applyPrivacyFilter(normalized, { isOwnerOrAdmin });
      return NextResponse.json(
        { success: true, data: [filtered], count: 1 },
        { status: 200 }
      );
    }

    let query = supabaseServer
      .from("alumni_profiles")
      .select("*", { count: "exact" });

    if (email) {
      const cleanLookupEmail = email.trim().toLowerCase();
      if (!isAdmin && caller?.email?.trim().toLowerCase() !== cleanLookupEmail) {
        return NextResponse.json(
          { success: false, error: "Forbidden" },
          { status: 403 }
        );
      }
      query = query.eq("email", cleanLookupEmail);
    }

    if (!isAdmin && !email) {
      query = query
        .eq("verification_status", "verified")
        .or("visibility.is.null,visibility.neq.private");
    }

    if (status) {
      query = query.eq("verification_status", status);
    }

    let { data, error, count } = await query
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

    if (error && isMissingColumnError(error)) {
      const retry = await query
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);
      data = retry.data;
      error = retry.error;
      count = retry.count;
    }

    if (error) {
      console.error("Supabase retrieve error:", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    const enriched = await Promise.all(
      (data ?? []).map((row) =>
        enrichProfilePicture(normalizeAlumniProfile(row as Record<string, unknown>))
      )
    );

    const filtered: AlumniProfile[] = [];
    for (const profile of enriched) {
      const isOwnerOrAdmin = isOwnerOrAdminForProfile(profile, caller, isAdmin);
      if (!isOwnerOrAdmin && !isPubliclyVisibleProfile(profile)) {
        continue;
      }
      filtered.push(applyPrivacyFilter(profile, { isOwnerOrAdmin }));
    }

    return NextResponse.json(
      {
        success: true,
        data: filtered,
        count: isAdmin ? count : filtered.length,
        limit,
        offset,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error:", message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const {
      id,
      username,
      verification_status,
      admin_remarks,
      remarks,
      email: bodyEmail,
    } = body;

    // Legacy admin status update path (strictly gated by requireAdmin)
    if (id && verification_status) {
      const adminAuth = await requireAdmin(req);
      if (!adminAuth.ok) return adminAuth.response;

      if (!UUID_REGEX.test(String(id).trim())) {
        return NextResponse.json(
          { success: false, error: "Invalid profile ID" },
          { status: 400 }
        );
      }

      const cleanInputStatus = String(verification_status).trim().toLowerCase();
      const allowedRaw = new Set<string>([...VERIFICATION_STATUSES, "pending", "approved", "revision"]);
      if (!allowedRaw.has(cleanInputStatus)) {
        return NextResponse.json(
          { success: false, error: "Invalid verification status" },
          { status: 400 }
        );
      }

      const normalizedStatus = normalizeVerificationStatus(cleanInputStatus);
      const updateData: Record<string, unknown> = {
        verification_status: normalizedStatus,
      };
      const resolvedRemarks =
        admin_remarks !== undefined ? admin_remarks : remarks;
      const cleanRemarks =
        resolvedRemarks === undefined || resolvedRemarks === null
          ? null
          : String(resolvedRemarks).trim() || null;

      if (resolvedRemarks !== undefined) {
        updateData.admin_remarks = cleanRemarks;
      }

      const cleanId = String(id).trim();
      let { data, error } = await supabaseServer
        .from("alumni_profiles")
        .update(updateData)
        .eq("id", cleanId)
        .select();

      if (error && isMissingColumnError(error)) {
        const fallbackUpdate: Record<string, unknown> = { ...updateData };
        delete fallbackUpdate.admin_remarks;
        if (cleanRemarks !== null) {
          fallbackUpdate.remarks = cleanRemarks;
        }
        let retry = await supabaseServer
          .from("alumni_profiles")
          .update(fallbackUpdate)
          .eq("id", cleanId)
          .select();
        if (retry.error && isMissingColumnError(retry.error)) {
          delete fallbackUpdate.remarks;
          retry = await supabaseServer
            .from("alumni_profiles")
            .update(fallbackUpdate)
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

      return NextResponse.json(
        {
          success: true,
          message: "Profile updated successfully",
          data: data.map((row) =>
            normalizeAlumniProfile(row as Record<string, unknown>)
          ),
        },
        { status: 200 }
      );
    }

    const caller = await verifySession(req);
    const isAdmin = isAdminUser(caller);

    // Single profile lookup by id or username
    if (id || username) {
      const target = String(id || username).trim();
      const { rows, error, matchedByUsername } = await findByIdOrUsername(target);
      if (error) {
        return NextResponse.json({ success: false, error }, { status: 500 });
      }

      if (rows.length === 0 || rows[0].deleted_at) {
        return NextResponse.json(
          { success: false, error: "Alumni profile not found" },
          { status: 404 }
        );
      }

      const normalized = await enrichProfilePicture(
        normalizeAlumniProfile(rows[0])
      );
      const isOwnerOrAdmin = isOwnerOrAdminForProfile(
        normalized,
        caller,
        isAdmin
      );

      const usernameIsPrivate =
        matchedByUsername &&
        normalized.privacy_settings?.username === "private";

      if (!isOwnerOrAdmin && (!isPubliclyVisibleProfile(normalized) || usernameIsPrivate)) {
        return NextResponse.json(
          { success: false, error: "Alumni profile not found" },
          { status: 404 }
        );
      }

      const filtered = applyPrivacyFilter(normalized, { isOwnerOrAdmin });
      return NextResponse.json(
        { success: true, data: [filtered], count: 1 },
        { status: 200 }
      );
    }

    // Email-based lookup (restricted to owner or admin)
    const lookupEmail = bodyEmail
      ? String(bodyEmail).trim().toLowerCase()
      : caller?.email?.trim().toLowerCase();

    if (!lookupEmail) {
      return NextResponse.json(
        { success: false, error: "ID, username, or email is required" },
        { status: 400 }
      );
    }

    if (!isAdmin && caller?.email?.trim().toLowerCase() !== lookupEmail) {
      return NextResponse.json(
        { success: false, error: "Forbidden" },
        { status: 403 }
      );
    }

    let { data, error } = await supabaseServer
      .from("alumni_profiles")
      .select("*")
      .eq("email", lookupEmail)
      .is("deleted_at", null)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error && isMissingColumnError(error)) {
      const retry = await supabaseServer
        .from("alumni_profiles")
        .select("*")
        .eq("email", lookupEmail)
        .order("created_at", { ascending: false })
        .limit(1);
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    const enrichedRows = await Promise.all(
      (data ?? []).map((row) =>
        enrichProfilePicture(normalizeAlumniProfile(row as Record<string, unknown>))
      )
    );

    const filtered = enrichedRows
      .filter((profile) => {
        const isOwnerOrAdmin = isOwnerOrAdminForProfile(profile, caller, isAdmin);
        return isOwnerOrAdmin || isPubliclyVisibleProfile(profile);
      })
      .map((profile) => {
        const isOwnerOrAdmin = isOwnerOrAdminForProfile(profile, caller, isAdmin);
        return applyPrivacyFilter(profile, { isOwnerOrAdmin });
      });

    return NextResponse.json(
      { success: true, data: filtered, count: filtered.length },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error:", message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;

    const body = await req.json().catch(() => ({}));
    const { id, verification_status, admin_remarks, remarks } = body;

    if (!id || !UUID_REGEX.test(String(id).trim()) || !verification_status) {
      return NextResponse.json(
        { success: false, error: "Valid ID and verification status are required" },
        { status: 400 }
      );
    }

    const cleanInputStatus = String(verification_status).trim().toLowerCase();
    const allowedRaw = new Set<string>([...VERIFICATION_STATUSES, "pending", "approved", "revision"]);
    if (!allowedRaw.has(cleanInputStatus)) {
      return NextResponse.json(
        { success: false, error: "Invalid verification status" },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {
      verification_status: normalizeVerificationStatus(cleanInputStatus),
    };

    const resolvedRemarks =
      admin_remarks !== undefined ? admin_remarks : remarks;
    const cleanRemarks =
      resolvedRemarks === undefined || resolvedRemarks === null
        ? null
        : String(resolvedRemarks).trim() || null;

    if (resolvedRemarks !== undefined) {
      updateData.admin_remarks = cleanRemarks;
    }

    const cleanId = String(id).trim();
    let { data, error } = await supabaseServer
      .from("alumni_profiles")
      .update(updateData)
      .eq("id", cleanId)
      .select();

    if (error && isMissingColumnError(error)) {
      const fallbackUpdate: Record<string, unknown> = { ...updateData };
      delete fallbackUpdate.admin_remarks;
      if (cleanRemarks !== null) {
        fallbackUpdate.remarks = cleanRemarks;
      }
      let retry = await supabaseServer
        .from("alumni_profiles")
        .update(fallbackUpdate)
        .eq("id", cleanId)
        .select();
      if (retry.error && isMissingColumnError(retry.error)) {
        delete fallbackUpdate.remarks;
        retry = await supabaseServer
          .from("alumni_profiles")
          .update(fallbackUpdate)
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

    return NextResponse.json(
      {
        success: true,
        message: "Profile updated successfully",
        data: data.map((row) =>
          normalizeAlumniProfile(row as Record<string, unknown>)
        ),
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error:", message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}
