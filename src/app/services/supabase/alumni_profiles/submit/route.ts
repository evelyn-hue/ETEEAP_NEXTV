import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { requireAuth, isAdminUser } from "@/lib/auth";
import {
  computeFullName,
  encodeAlumniMeta,
  mergePrivacySettings,
  normalizeAlumniProfile,
  normalizeVerificationStatus,
  sanitizeHttpUrl,
  WorkExperience,
} from "@/lib/alumni";

function isMissingColumnError(error: { code?: string; message?: string } | null): boolean {
  if (!error) return false;
  if (error.code === "PGRST204" || error.code === "42703") return true;
  const msg = error.message ?? "";
  return /column .* does not exist|Could not find the .* column/i.test(msg);
}

function toCleanStringArray(value: unknown): string[] {
  if (Array.isArray(value)) {
    return value.map((item) => String(item ?? "").trim()).filter(Boolean);
  }
  if (typeof value === "string" && value.trim()) {
    return [value.trim()];
  }
  return [];
}

function toCleanWorkExperiences(value: unknown): WorkExperience[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === "object")
    )
    .map((item) => ({
      company_name: String(item.company_name ?? "").trim(),
      job_position: String(item.job_position ?? "").trim(),
      industry_category: String(item.industry_category ?? "").trim() || undefined,
      start_date: String(item.start_date ?? "").trim(),
      end_date: String(item.end_date ?? "").trim() || undefined,
      description: String(item.description ?? "").trim() || undefined,
    }))
    .filter((item) => item.company_name || item.job_position);
}

export async function POST(req: NextRequest) {
  try {
    const authResult = await requireAuth(req);
    if (!authResult.ok) return authResult.response;

    const caller = authResult.user;
    const isCallerAdmin = isAdminUser(caller);

    let isApplicantOnly = !isCallerAdmin && String(caller.role ?? "").toLowerCase() === "applicant";
    if (isApplicantOnly) {
      const { data: authRow } = await supabaseServer
        .from("auth")
        .select("user_type")
        .eq("email", caller.email.toLowerCase())
        .maybeSingle();
      if (String((authRow as { user_type?: string } | null)?.user_type ?? "").toLowerCase() === "alumni") {
        isApplicantOnly = false;
      }
    }

    if (isApplicantOnly) {
      return NextResponse.json(
        { success: false, error: "Only alumni accounts can submit an alumni profile" },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json(
        { success: false, error: "Invalid JSON body" },
        { status: 400 }
      );
    }

    const rawEmail = body.email ?? caller.email;
    const normalizedEmail = String(rawEmail ?? "").trim().toLowerCase();

    if (!normalizedEmail) {
      return NextResponse.json(
        { success: false, error: "Email is required" },
        { status: 400 }
      );
    }

    if (!isCallerAdmin && caller.email.toLowerCase() !== normalizedEmail) {
      return NextResponse.json(
        {
          success: false,
          error: "You can only submit an alumni profile for your own account",
        },
        { status: 403 }
      );
    }

    const firstName = String(body.first_name ?? "").trim() || null;
    const middleName = String(body.middle_name ?? "").trim() || null;
    const lastName = String(body.last_name ?? "").trim() || null;
    const fullName = computeFullName(
      firstName,
      middleName,
      lastName,
      body.full_name
    );

    if (!fullName) {
      return NextResponse.json(
        {
          success: false,
          error: "Full name (or first and last name) is required",
        },
        { status: 400 }
      );
    }

    const username =
      String(body.username ?? body.nickname ?? "").trim() || null;
    const contactNumber = String(body.contact_number ?? "").trim() || null;
    const dateOfBirth =
      String(body.date_of_birth ?? body.birthday ?? "").trim() || null;
    const sex = String(body.sex ?? "").trim() || null;
    const rawProfilePic = String(body.profile_picture ?? "").trim();
    const profilePicture = rawProfilePic
      ? rawProfilePic.startsWith("data:image/")
        ? rawProfilePic
        : sanitizeHttpUrl(rawProfilePic)
      : null;
    if (rawProfilePic && !profilePicture) {
      return NextResponse.json(
        { success: false, error: "Invalid profile picture URL" },
        { status: 400 }
      );
    }
    const location = String(body.location ?? "").trim() || null;

    const programs = toCleanStringArray(body.programs ?? body.program);
    const graduationYear = String(body.graduation_year ?? "").trim() || null;
    const academicAwards = String(body.academic_awards ?? "").trim() || null;
    const educationalAttainments = toCleanStringArray(
      body.educational_attainments
    );

    const currentPosition = String(body.current_position ?? "").trim() || null;
    const companyName = String(body.company_name ?? "").trim() || null;
    const industryCategory =
      String(body.industry_category ?? "").trim() || null;
    const workExperiences = toCleanWorkExperiences(body.work_experiences);

    const skills = toCleanStringArray(body.skills);
    if (skills.some((skill) => skill.length > 50)) {
      return NextResponse.json(
        { success: false, error: "Each skill must be 50 characters or fewer" },
        { status: 400 }
      );
    }
    const certificates = toCleanStringArray(body.certificates);
    const aboutMe = String(body.about_me ?? "").trim() || null;
    if (aboutMe && aboutMe.length > 250) {
      return NextResponse.json(
        { success: false, error: "About Me must be 250 characters or fewer" },
        { status: 400 }
      );
    }
    const rawResumeUrl = String(body.resume_url ?? body.linkedin_url ?? "").trim();
    const linkedinUrl = rawResumeUrl ? sanitizeHttpUrl(rawResumeUrl) : null;
    if (rawResumeUrl && !linkedinUrl) {
      return NextResponse.json(
        { success: false, error: "Resume Link must start with http:// or https://" },
        { status: 400 }
      );
    }

    const privacySettings = mergePrivacySettings(body.privacy_settings);
    const visibility = body.visibility === "private" ? "private" : "public";

    const { data: existingProfiles, error: lookupError } = await supabaseServer
      .from("alumni_profiles")
      .select("id, verification_status, created_at")
      .ilike("email", normalizedEmail.replace(/[\\%_]/g, "\\$&"))
      .order("created_at", { ascending: false });

    if (lookupError) {
      console.error("Supabase lookup error:", lookupError);
      return NextResponse.json(
        { success: false, error: lookupError.message },
        { status: 500 }
      );
    }

    const existingActive =
      (existingProfiles ?? []).find(
        (profile) =>
          normalizeVerificationStatus(profile.verification_status) !== "rejected"
      ) ?? existingProfiles?.[0];

    // Check username uniqueness if provided
    if (username) {
      try {
        const escapedUsername = username.replace(/[\\%_]/g, "\\$&");
        let usernameQuery = supabaseServer
          .from("alumni_profiles")
          .select("id")
          .ilike("username", escapedUsername)
          .neq("verification_status", "rejected")
          .limit(1);

        if (existingActive?.id) {
          usernameQuery = usernameQuery.neq("id", existingActive.id);
        }

        const { data: conflictRows, error: usernameError } =
          await usernameQuery;
        if (!usernameError && conflictRows && conflictRows.length > 0) {
          return NextResponse.json(
            { success: false, error: "Username is already taken" },
            { status: 409 }
          );
        }
      } catch {
        // Ignore if username column is not migrated yet
      }
    }

    const nowIso = new Date().toISOString();

    const fullPayload: Record<string, unknown> = {
      username,
      email: normalizedEmail,
      contact_number: contactNumber,
      first_name: firstName,
      middle_name: middleName,
      last_name: lastName,
      full_name: fullName,
      nickname: username ?? (String(body.nickname ?? "").trim() || null),
      date_of_birth: dateOfBirth,
      birthday: dateOfBirth,
      sex,
      location,
      programs,
      graduation_year: graduationYear,
      academic_awards: academicAwards,
      educational_attainments: educationalAttainments,
      current_position: currentPosition,
      company_name: companyName,
      industry_category: industryCategory,
      work_experiences: workExperiences,
      skills,
      certificates,
      about_me: aboutMe,
      linkedin_url: linkedinUrl,
      experience:
        String(body.experience ?? "").trim() ||
        [currentPosition, companyName].filter(Boolean).join(" at ") ||
        null,
      transformation: String(body.transformation ?? "").trim() || null,
      visibility,
      privacy_settings: privacySettings,
      updated_at: nowIso,
    };

    if (profilePicture) {
      fullPayload.profile_picture = profilePicture;
    }

    const extendedMeta = {
      username,
      contact_number: contactNumber,
      first_name: firstName,
      middle_name: middleName,
      last_name: lastName,
      date_of_birth: dateOfBirth,
      sex,
      location,
      academic_awards: academicAwards,
      current_position: currentPosition,
      company_name: companyName,
      industry_category: industryCategory,
      skills,
      about_me: aboutMe,
      linkedin_url: linkedinUrl,
      resume_url: linkedinUrl,
      privacy_settings: privacySettings,
      updated_at: nowIso,
      transformation: String(body.transformation ?? "").trim() || null,
    };

    const baseFallbackPayload: Record<string, unknown> = {
      full_name: fullName,
      nickname: username ?? (String(body.nickname ?? "").trim() || ""),
      graduation_year: graduationYear,
      birthday: dateOfBirth,
      educational_attainments: educationalAttainments,
      programs,
      certificates,
      work_experiences: workExperiences,
      experience: fullPayload.experience,
      transformation: encodeAlumniMeta(extendedMeta),
      visibility,
      email: normalizedEmail,
    };

    if (profilePicture) {
      baseFallbackPayload.profile_picture = profilePicture;
    }

    if (existingActive) {
      const currentStatus = normalizeVerificationStatus(
        existingActive.verification_status
      );
      // Re-verification rule: if a verified, needs_revision, or rejected alumnus updates profile info,
      // reset verification_status to pending_verification and clear stale admin_remarks.
      if (
        !isCallerAdmin &&
        (currentStatus === "verified" ||
          currentStatus === "needs_revision" ||
          currentStatus === "rejected")
      ) {
        fullPayload.verification_status = "pending_verification";
        fullPayload.admin_remarks = null;
        baseFallbackPayload.verification_status = "pending_verification";
      }

      let { data, error } = await supabaseServer
        .from("alumni_profiles")
        .update(fullPayload)
        .eq("id", existingActive.id)
        .select();

      if (error && isMissingColumnError(error)) {
        let retry = await supabaseServer
          .from("alumni_profiles")
          .update(baseFallbackPayload)
          .eq("id", existingActive.id)
          .select();
        if (retry.error && isMissingColumnError(retry.error)) {
          const minimalFallback = { ...baseFallbackPayload };
          delete minimalFallback.profile_picture;
          delete minimalFallback.is_graduate;
          retry = await supabaseServer
            .from("alumni_profiles")
            .update(minimalFallback)
            .eq("id", existingActive.id)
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

      const normalized = (data ?? []).map((row) =>
        normalizeAlumniProfile(row as Record<string, unknown>)
      );

      return NextResponse.json(
        {
          success: true,
          message:
            fullPayload.verification_status === "pending_verification"
              ? "Alumni profile updated and submitted for re-verification"
              : "Alumni profile saved successfully",
          data: normalized,
        },
        { status: 200 }
      );
    }

    fullPayload.verification_status = "pending_verification";
    fullPayload.is_graduate = false;
    baseFallbackPayload.verification_status = "pending_verification";
    baseFallbackPayload.is_graduate = false;

    let { data, error } = await supabaseServer
      .from("alumni_profiles")
      .insert([fullPayload])
      .select();

    if (error && isMissingColumnError(error)) {
      let retry = await supabaseServer
        .from("alumni_profiles")
        .insert([baseFallbackPayload])
        .select();
      if (retry.error && isMissingColumnError(retry.error)) {
        const minimalFallback = { ...baseFallbackPayload };
        delete minimalFallback.profile_picture;
        delete minimalFallback.is_graduate;
        retry = await supabaseServer
          .from("alumni_profiles")
          .insert([minimalFallback])
          .select();
      }
      data = retry.data;
      error = retry.error;
    }

    if (error) {
      console.error("Supabase insert error:", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 }
      );
    }

    const normalized = (data ?? []).map((row) =>
      normalizeAlumniProfile(row as Record<string, unknown>)
    );

    return NextResponse.json(
      {
        success: true,
        message: "Alumni profile submitted successfully",
        data: normalized,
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
