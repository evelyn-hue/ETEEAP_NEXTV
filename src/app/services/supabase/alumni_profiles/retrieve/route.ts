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

async function findByIdOrUsername(
  idOrUsername: string
): Promise<{ rows: Record<string, unknown>[]; error: string | null }> {
  const clean = idOrUsername.trim();

  if (UUID_REGEX.test(clean)) {
    const { data, error } = await supabaseServer
      .from("alumni_profiles")
      .select("*")
      .eq("id", clean)
      .limit(1);

    if (error) return { rows: [], error: error.message };
    if (data && data.length > 0) {
      return { rows: data as Record<string, unknown>[], error: null };
    }
  }

  // Try username column first, fallback to nickname if username column is not migrated
  const { data: byUsername, error: usernameError } = await supabaseServer
    .from("alumni_profiles")
    .select("*")
    .ilike("username", clean)
    .order("created_at", { ascending: false })
    .limit(1);

  if (!usernameError) {
    return {
      rows: (byUsername ?? []) as Record<string, unknown>[],
      error: null,
    };
  }

  if (isMissingColumnError(usernameError)) {
    const { data: byNickname, error: nicknameError } = await supabaseServer
      .from("alumni_profiles")
      .select("*")
      .ilike("nickname", clean)
      .order("created_at", { ascending: false })
      .limit(1);

    if (nicknameError) return { rows: [], error: nicknameError.message };
    return {
      rows: (byNickname ?? []) as Record<string, unknown>[],
      error: null,
    };
  }

  return { rows: [], error: usernameError.message };
}

function filterProfilesForCaller(
  rows: Record<string, unknown>[],
  caller: AuthUser | null,
  isAdmin: boolean
): AlumniProfile[] {
  const result: AlumniProfile[] = [];
  for (const row of rows) {
    const normalized = normalizeAlumniProfile(row);
    const isOwnerOrAdmin = isOwnerOrAdminForProfile(normalized, caller, isAdmin);
    if (!isOwnerOrAdmin && normalized.verification_status !== "verified") {
      continue;
    }
    result.push(applyPrivacyFilter(normalized, { isOwnerOrAdmin }));
  }
  return result;
}

export async function GET(req: NextRequest) {
  try {
    const caller = await verifySession(req);
    const isAdmin = isAdminUser(caller);

    const searchParams = req.nextUrl.searchParams;
    const id = searchParams.get("id");
    const username = searchParams.get("username");
    const email = searchParams.get("email");
    const status = searchParams.get("status");
    const limit = parseInt(searchParams.get("limit") || "50", 10);
    const offset = parseInt(searchParams.get("offset") || "0", 10);

    // Single profile lookup by id or username
    if (id || username) {
      const target = (id || username || "").trim();
      const { rows, error } = await findByIdOrUsername(target);
      if (error) {
        return NextResponse.json(
          { success: false, error },
          { status: 500 }
        );
      }

      if (rows.length === 0) {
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

      if (!isOwnerOrAdmin && normalized.verification_status !== "verified") {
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
      query = query.eq("email", email.trim().toLowerCase());
    }

    if (status) {
      query = query.eq("verification_status", status);
    }

    const { data, error, count } = await query
      .order("created_at", { ascending: false })
      .range(offset, offset + limit - 1);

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
      if (!isOwnerOrAdmin && profile.verification_status !== "verified") {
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

      const normalizedStatus = normalizeVerificationStatus(verification_status);
      if (!VERIFICATION_STATUSES.includes(normalizedStatus)) {
        return NextResponse.json(
          { success: false, error: "Invalid verification status" },
          { status: 400 }
        );
      }

      const updateData: Record<string, unknown> = {
        verification_status: normalizedStatus,
      };
      const resolvedRemarks =
        admin_remarks !== undefined ? admin_remarks : remarks;
      if (resolvedRemarks !== undefined) {
        updateData.admin_remarks = resolvedRemarks;
        updateData.remarks = resolvedRemarks;
      }

      let { data, error } = await supabaseServer
        .from("alumni_profiles")
        .update(updateData)
        .eq("id", id)
        .select();

      if (error && isMissingColumnError(error)) {
        const fallbackUpdate = { ...updateData };
        delete fallbackUpdate.admin_remarks;
        const retry = await supabaseServer
          .from("alumni_profiles")
          .update(fallbackUpdate)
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

      return NextResponse.json(
        {
          success: true,
          message: "Profile updated successfully",
          data: (data ?? []).map((row) =>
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
      const { rows, error } = await findByIdOrUsername(target);
      if (error) {
        return NextResponse.json({ success: false, error }, { status: 500 });
      }

      if (rows.length === 0) {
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

      if (!isOwnerOrAdmin && normalized.verification_status !== "verified") {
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

    // Email-based lookup (used by Fetch_to)
    const lookupEmail = bodyEmail
      ? String(bodyEmail).trim().toLowerCase()
      : caller?.email?.trim().toLowerCase();

    if (!lookupEmail) {
      return NextResponse.json(
        { success: false, error: "ID, username, or email is required" },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseServer
      .from("alumni_profiles")
      .select("*")
      .eq("email", lookupEmail)
      .order("created_at", { ascending: false })
      .limit(1);

    if (error) {
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    const filtered = filterProfilesForCaller(
      (data ?? []) as Record<string, unknown>[],
      caller,
      isAdmin
    );

    const enriched = await Promise.all(
      filtered.map((p) => enrichProfilePicture(p))
    );

    return NextResponse.json(
      { success: true, data: enriched, count: enriched.length },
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

    const body = await req.json();
    const { id, verification_status, admin_remarks, remarks } = body;

    if (!id || !verification_status) {
      return NextResponse.json(
        { success: false, error: "ID and verification status are required" },
        { status: 400 }
      );
    }

    const updateData: Record<string, unknown> = {
      verification_status: normalizeVerificationStatus(verification_status),
    };

    const resolvedRemarks =
      admin_remarks !== undefined ? admin_remarks : remarks;
    if (resolvedRemarks !== undefined) {
      updateData.admin_remarks = resolvedRemarks;
      updateData.remarks = resolvedRemarks;
    }

    let { data, error } = await supabaseServer
      .from("alumni_profiles")
      .update(updateData)
      .eq("id", id)
      .select();

    if (error && isMissingColumnError(error)) {
      const fallbackUpdate = { ...updateData };
      delete fallbackUpdate.admin_remarks;
      const retry = await supabaseServer
        .from("alumni_profiles")
        .update(fallbackUpdate)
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

    return NextResponse.json(
      {
        success: true,
        message: "Profile updated successfully",
        data: (data ?? []).map((row) =>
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
