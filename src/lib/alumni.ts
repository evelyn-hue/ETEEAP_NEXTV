export type VerificationStatus =
  | "pending_verification"
  | "verified"
  | "needs_revision"
  | "rejected";

export type PrivacyVisibility = "public" | "private";

export type PrivacySettings = Record<string, PrivacyVisibility>;

export interface WorkExperience {
  company_name: string;
  job_position: string;
  industry_category?: string;
  start_date: string;
  end_date?: string;
  description?: string;
}

export interface AlumniProfile {
  id?: string;
  created_at?: string;
  updated_at?: string;

  // Personal Information
  username?: string | null;
  email: string;
  contact_number?: string | null;
  first_name?: string | null;
  middle_name?: string | null;
  last_name?: string | null;
  full_name: string;
  nickname?: string | null;
  date_of_birth?: string | null;
  birthday?: string | null;
  sex?: string | null;
  profile_picture?: string | null;
  location?: string | null;

  // Academic Information
  programs: string[];
  graduation_year?: string | null;
  academic_awards?: string | null;
  educational_attainments?: string[];

  // Employment Information
  current_position?: string | null;
  company_name?: string | null;
  industry_category?: string | null;
  work_experiences: WorkExperience[];

  // Professional Information
  skills: string[];
  certificates: string[];
  about_me?: string | null;
  linkedin_url?: string | null;
  resume_url?: string | null;

  // Legacy fields retained for compatibility
  experience?: string | null;
  transformation?: string | null;

  // Privacy & Verification
  visibility?: PrivacyVisibility;
  privacy_settings: PrivacySettings;
  verification_status: VerificationStatus;
  admin_remarks?: string | null;
  remarks?: string | null;
  is_graduate?: boolean;
}

export const VERIFICATION_STATUSES = [
  "pending_verification",
  "verified",
  "needs_revision",
  "rejected",
] as const;

export const VERIFICATION_STATUS_META: Record<
  VerificationStatus,
  { value: VerificationStatus; label: string; description: string }
> = {
  pending_verification: {
    value: "pending_verification",
    label: "Pending Verification",
    description: "Your profile is awaiting administrator review.",
  },
  verified: {
    value: "verified",
    label: "Verified",
    description: "Your profile is verified and visible in the alumni directory.",
  },
  needs_revision: {
    value: "needs_revision",
    label: "Needs Revision",
    description: "Please review the administrator remarks and update your profile.",
  },
  rejected: {
    value: "rejected",
    label: "Rejected",
    description: "Your alumni profile submission was not approved.",
  },
};

export function normalizeVerificationStatus(
  status?: string | null
): VerificationStatus {
  const clean = String(status ?? "")
    .trim()
    .toLowerCase();

  if (clean === "verified" || clean === "approved") {
    return "verified";
  }
  if (clean === "needs_revision" || clean === "revision") {
    return "needs_revision";
  }
  if (clean === "rejected") {
    return "rejected";
  }
  // Legacy 'pending' and any unknown/empty value map to 'pending_verification'
  return "pending_verification";
}

const MAX_GRAD_START_YEAR = Math.max(2025, new Date().getFullYear());

export const GRADUATION_YEAR_OPTIONS: string[] = Array.from(
  { length: MAX_GRAD_START_YEAR - 1990 + 1 },
  (_, index) => {
    const startYear = MAX_GRAD_START_YEAR - index;
    return `${startYear}-${startYear + 1}`;
  }
);

export const DEFAULT_PRIVACY_SETTINGS: PrivacySettings = {
  username: "public",
  email: "private",
  contact_number: "private",
  first_name: "public",
  middle_name: "public",
  last_name: "public",
  full_name: "public",
  date_of_birth: "private",
  sex: "public",
  profile_picture: "public",
  location: "private",
  programs: "public",
  graduation_year: "public",
  academic_awards: "public",
  educational_attainments: "public",
  current_position: "public",
  company_name: "public",
  industry_category: "public",
  work_experiences: "public",
  skills: "public",
  certificates: "public",
  about_me: "public",
  linkedin_url: "public",
};

export const PRIVACY_FIELD_ALIASES: Record<string, string> = {
  birthday: "date_of_birth",
  nickname: "username",
  resume_url: "linkedin_url",
};

export function sanitizeHttpUrl(value?: string | null): string | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function mergePrivacySettings(
  input?: Record<string, unknown> | null
): PrivacySettings {
  const merged: PrivacySettings = { ...DEFAULT_PRIVACY_SETTINGS };
  if (!input || typeof input !== "object") {
    return merged;
  }

  for (const [rawKey, rawValue] of Object.entries(input)) {
    const key = PRIVACY_FIELD_ALIASES[rawKey] ?? rawKey;
    if (rawValue === "public" || rawValue === "private") {
      merged[key] = rawValue;
    }
  }

  return merged;
}

export function isFieldPublic(
  privacy: PrivacySettings,
  field: string
): boolean {
  const canonical = PRIVACY_FIELD_ALIASES[field] ?? field;
  const setting = privacy[canonical] ?? DEFAULT_PRIVACY_SETTINGS[canonical];
  return setting !== "private";
}

export function computeFullName(
  firstName?: string | null,
  middleName?: string | null,
  lastName?: string | null,
  fallback?: string | null
): string {
  const parts = [firstName, middleName, lastName]
    .map((part) => String(part ?? "").trim())
    .filter(Boolean);

  if (parts.length > 0) {
    return parts.join(" ");
  }

  return String(fallback ?? "").trim();
}

export const ALUMNI_META_PREFIX = "__ALUMNI_META__:";

export function encodeAlumniMeta(meta: Record<string, unknown>): string {
  return `${ALUMNI_META_PREFIX}${JSON.stringify(meta)}`;
}

export function decodeAlumniMeta(
  raw?: unknown
): Record<string, unknown> | null {
  if (typeof raw !== "string" || !raw.startsWith(ALUMNI_META_PREFIX)) {
    return null;
  }
  try {
    const parsed = JSON.parse(raw.slice(ALUMNI_META_PREFIX.length));
    return parsed && typeof parsed === "object"
      ? (parsed as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function toStringArray(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? "").trim()).filter(Boolean);
}

function toWorkExperiences(value: unknown): WorkExperience[] {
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

export function normalizeAlumniProfile(
  row: Record<string, unknown>
): AlumniProfile {
  const meta = decodeAlumniMeta(row.transformation);
  const pick = <T = unknown>(key: string): T | undefined => {
    const top = row[key];
    if (top !== undefined && top !== null && top !== "") {
      return top as T;
    }
    return meta ? (meta[key] as T | undefined) : undefined;
  };

  const pickStr = (key: string): string => {
    const val = pick<unknown>(key);
    return val === undefined || val === null ? "" : String(val).trim();
  };

  const firstName = pickStr("first_name") || null;
  const middleName = pickStr("middle_name") || null;
  const lastName = pickStr("last_name") || null;
  const fullName = computeFullName(
    firstName,
    middleName,
    lastName,
    pickStr("full_name") || null
  );

  const dob = (pickStr("date_of_birth") || pickStr("birthday")) || null;

  const rowPrivacyObj =
    row.privacy_settings &&
    typeof row.privacy_settings === "object" &&
    !Array.isArray(row.privacy_settings) &&
    Object.keys(row.privacy_settings as Record<string, unknown>).length > 0
      ? (row.privacy_settings as Record<string, unknown>)
      : null;

  const metaPrivacyObj =
    meta?.privacy_settings &&
    typeof meta.privacy_settings === "object" &&
    !Array.isArray(meta.privacy_settings)
      ? (meta.privacy_settings as Record<string, unknown>)
      : null;

  const rawPrivacy = rowPrivacyObj ?? metaPrivacyObj;

  const adminRemarks = (pickStr("admin_remarks") || pickStr("remarks")) || null;

  const rawTransformation =
    typeof row.transformation === "string" &&
    row.transformation.startsWith(ALUMNI_META_PREFIX)
      ? (typeof meta?.transformation === "string" ? meta.transformation.trim() || null : null)
      : (typeof row.transformation === "string" ? row.transformation.trim() || null : null);

  return {
    id: row.id ? String(row.id) : undefined,
    created_at: row.created_at ? String(row.created_at) : undefined,
    updated_at: pickStr("updated_at") || undefined,

    username: (pickStr("username") || pickStr("nickname")) || null,
    email: String(row.email ?? "")
      .trim()
      .toLowerCase(),
    contact_number: pickStr("contact_number") || null,
    first_name: firstName,
    middle_name: middleName,
    last_name: lastName,
    full_name: fullName,
    nickname: pickStr("nickname") || null,
    date_of_birth: dob,
    birthday: dob,
    sex: pickStr("sex") || null,
    profile_picture: pickStr("profile_picture") || null,
    location: pickStr("location") || null,

    programs: toStringArray(row.programs ?? meta?.programs),
    graduation_year: pickStr("graduation_year") || null,
    academic_awards: pickStr("academic_awards") || null,
    educational_attainments: toStringArray(
      row.educational_attainments ?? meta?.educational_attainments
    ),

    current_position: pickStr("current_position") || null,
    company_name: pickStr("company_name") || null,
    industry_category: pickStr("industry_category") || null,
    work_experiences: toWorkExperiences(
      row.work_experiences ?? meta?.work_experiences
    ),

    skills: toStringArray(row.skills ?? meta?.skills),
    certificates: toStringArray(row.certificates ?? meta?.certificates),
    about_me: pickStr("about_me") || null,
    linkedin_url: pickStr("resume_url") || pickStr("linkedin_url") || null,
    resume_url: pickStr("resume_url") || pickStr("linkedin_url") || null,

    experience: pickStr("experience") || null,
    transformation: rawTransformation,

    visibility:
      row.visibility === "private" ? "private" : "public",
    privacy_settings: mergePrivacySettings(rawPrivacy),
    verification_status: normalizeVerificationStatus(
      row.verification_status as string | null | undefined
    ),
    admin_remarks: adminRemarks,
    remarks: adminRemarks,
    is_graduate: row.is_graduate === true || row.is_graduate === "true",
  };
}

const ARRAY_PRIVACY_FIELDS = new Set([
  "programs",
  "work_experiences",
  "skills",
  "certificates",
  "educational_attainments",
]);

const STRING_PRIVACY_FIELDS: Array<keyof AlumniProfile> = [
  "username",
  "email",
  "contact_number",
  "first_name",
  "middle_name",
  "last_name",
  "full_name",
  "date_of_birth",
  "birthday",
  "sex",
  "profile_picture",
  "location",
  "graduation_year",
  "academic_awards",
  "current_position",
  "company_name",
  "industry_category",
  "about_me",
  "linkedin_url",
  "resume_url",
];

export function applyPrivacyFilter(
  profile: AlumniProfile,
  options: { isOwnerOrAdmin: boolean }
): AlumniProfile {
  if (options.isOwnerOrAdmin) {
    return profile;
  }

  const privacy = mergePrivacySettings(profile.privacy_settings);
  const filtered: AlumniProfile = {
    ...profile,
    privacy_settings: privacy,
    admin_remarks: null,
    remarks: null,
  };

  const allNamePartsPrivate =
    !isFieldPublic(privacy, "first_name") &&
    !isFieldPublic(privacy, "middle_name") &&
    !isFieldPublic(privacy, "last_name");

  for (const field of STRING_PRIVACY_FIELDS) {
    const fieldVisible =
      field === "full_name"
        ? isFieldPublic(privacy, "full_name") && !allNamePartsPrivate
        : isFieldPublic(privacy, field);

    if (!fieldVisible) {
      if (field === "email") {
        filtered.email = "";
      } else if (field === "full_name") {
        filtered.full_name = isFieldPublic(privacy, "username")
          ? profile.username || "Alumni Member"
          : "Alumni Member";
      } else {
        (filtered as unknown as Record<string, unknown>)[field] = null;
      }
    }
  }

  if (!isFieldPublic(privacy, "username")) {
    filtered.nickname = null;
  }

  if (!isFieldPublic(privacy, "current_position") && !isFieldPublic(privacy, "company_name")) {
    filtered.experience = null;
  }

  if (!isFieldPublic(privacy, "about_me")) {
    filtered.transformation = null;
  }

  for (const field of ARRAY_PRIVACY_FIELDS) {
    if (!isFieldPublic(privacy, field)) {
      (filtered as unknown as Record<string, unknown>)[field] = [];
    }
  }

  return filtered;
}
