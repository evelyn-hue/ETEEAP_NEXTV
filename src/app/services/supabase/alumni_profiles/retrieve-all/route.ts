import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { verifySession, isAdminUser } from "@/lib/auth";
import {
  applyPrivacyFilter,
  normalizeAlumniProfile,
} from "@/lib/alumni";

export async function POST(req: NextRequest) {
  try {
    const caller = await verifySession(req);
    const isCallerAdmin = isAdminUser(caller);

    let query = supabaseServer
      .from("alumni_profiles")
      .select("*")
      .order("created_at", { ascending: false });

    // Public/non-admin callers only get verified, non-private alumni
    if (!isCallerAdmin) {
      query = query
        .eq("verification_status", "verified")
        .or("visibility.is.null,visibility.neq.private");
    }

    const { data, error } = await query;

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
        let profile = normalizeAlumniProfile(rawRow as Record<string, unknown>);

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

        return applyPrivacyFilter(profile, { isOwnerOrAdmin });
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
