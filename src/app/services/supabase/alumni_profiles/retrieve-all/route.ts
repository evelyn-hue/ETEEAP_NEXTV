import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { verifySession, isAdminUser } from "@/lib/auth";
import {
  applyPrivacyFilter,
  normalizeAlumniProfile,
} from "@/lib/alumni";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST204" || error.code === "42703") return true;
  const msg = error.message ?? "";
  return /column .* does not exist|Could not find the .* column/i.test(msg);
}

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

export async function POST(req: NextRequest) {
  try {
    const caller = await verifySession(req);
    const isCallerAdmin = isAdminUser(caller);
    const body = await req.json().catch(() => ({}));
    const fetchTrash = isCallerAdmin && Boolean(body?.trash);

    await purgeExpiredTrash();

    let query = supabaseServer
      .from("alumni_profiles")
      .select("*");

    if (fetchTrash) {
      query = query
        .not("deleted_at", "is", null)
        .order("deleted_at", { ascending: false });
    } else {
      query = query
        .is("deleted_at", null)
        .order("created_at", { ascending: false });
    }

    // Public/non-admin callers only get verified, non-private alumni
    if (!isCallerAdmin) {
      query = query
        .eq("verification_status", "verified")
        .or("visibility.is.null,visibility.neq.private");
    }

    let { data, error } = await query;

    if (error && isMissingColumnError(error)) {
      if (fetchTrash) {
        return NextResponse.json({ success: true, data: [] }, { status: 200 });
      }
      let fallbackQuery = supabaseServer
        .from("alumni_profiles")
        .select("*")
        .order("created_at", { ascending: false });

      if (!isCallerAdmin) {
        fallbackQuery = fallbackQuery
          .eq("verification_status", "verified")
          .or("visibility.is.null,visibility.neq.private");
      }

      const retry = await fallbackQuery;
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error("Supabase select error:", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    // Normalize, enrich missing profile_picture, and enforce per-field privacy
    const processed = await Promise.all(
      (data || []).map(async (rawRow) => {
        const rowRecord = rawRow as Record<string, unknown>;
        let profile = normalizeAlumniProfile(rowRecord);

        if (!profile.profile_picture && profile.email) {
          try {
            const { data: authUser } = await supabaseServer
              .from("auth")
              .select("profilePicture")
              .eq("email", profile.email.trim().toLowerCase())
              .limit(1)
              .single();

            if (authUser?.profilePicture) {
              profile = { ...profile, profile_picture: authUser.profilePicture };
            }
          } catch {
            // auth lookup failed — skip enrichment
          }
        }

        const isOwnerOrAdmin =
          isCallerAdmin ||
          (Boolean(caller?.email) &&
            Boolean(profile.email) &&
            caller!.email.toLowerCase().trim() ===
              profile.email.toLowerCase().trim());

        const filtered = applyPrivacyFilter(profile, { isOwnerOrAdmin });
        if (isCallerAdmin) {
          return {
            ...filtered,
            deleted_at: rowRecord.deleted_at ? String(rowRecord.deleted_at) : null,
          };
        }
        return filtered;
      })
    );

    return NextResponse.json(
      { success: true, data: processed },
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
