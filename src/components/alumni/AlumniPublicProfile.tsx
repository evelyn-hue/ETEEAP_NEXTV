"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowLeft,
  Award,
  Briefcase,
  Building2,
  Calendar,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  Mail,
  MapPin,
  Phone,
  Sparkles,
  User,
  X,
} from "lucide-react";
import Fetch_to from "@/utilities/Fetch_to";
import Skeleton from "@/components/shared/Skeleton";
import {
  type AlumniProfile,
  isFieldPublic,
  mergePrivacySettings,
  normalizeVerificationStatus,
  sanitizeHttpUrl,
} from "@/lib/alumni";

interface AlumniPublicProfileProps {
  id: string;
}

export default function AlumniPublicProfile({ id }: AlumniPublicProfileProps) {
  const [profile, setProfile] = useState<AlumniProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [showPictureModal, setShowPictureModal] = useState(false);

  useEffect(() => {
    if (!showPictureModal) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowPictureModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [showPictureModal]);

  useEffect(() => {
    let cancelled = false;
    const fetchProfile = async () => {
      setLoading(true);
      setNotFound(false);
      try {
        const result = await Fetch_to("/services/supabase/alumni_profiles/retrieve", {
          id,
        });
        if (cancelled) return;
        if (result.success) {
          const list: AlumniProfile[] = Array.isArray(result.data)
            ? result.data
            : result.data?.data || [];
          const found = list[0];
          if (
            found &&
            normalizeVerificationStatus(found.verification_status) === "verified" &&
            found.visibility !== "private"
          ) {
            setProfile(found);
          } else {
            setNotFound(true);
          }
        } else {
          setNotFound(true);
        }
      } catch {
        if (!cancelled) setNotFound(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    if (id) {
      fetchProfile();
    } else {
      setNotFound(true);
      setLoading(false);
    }

    return () => {
      cancelled = true;
    };
  }, [id]);

  const getInitials = (name: string) => {
    return name
      .replace(/^@/, "")
      .split(" ")
      .filter(Boolean)
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2) || "A";
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-6 pt-24 pb-16 space-y-6">
        <Skeleton className="h-5 w-40 rounded" />
        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/60 overflow-hidden">
          <Skeleton className="h-36 w-full" />
          <div className="p-8 space-y-4">
            <Skeleton className="h-24 w-24 rounded-full -mt-16" />
            <Skeleton className="h-7 w-64" />
            <Skeleton className="h-5 w-80" />
            <Skeleton className="h-24 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (notFound || !profile) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-24">
        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/60 p-12 text-center">
          <div className="w-16 h-16 bg-slate-100 rounded-full flex items-center justify-center mx-auto mb-5">
            <User className="w-8 h-8 text-slate-400" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 font-display mb-2">
            Alumni Profile Not Found
          </h1>
          <p className="text-slate-600 mb-8 max-w-md mx-auto">
            This alumni profile is either unavailable, pending verification, or set to private.
          </p>
          <Link
            href="/alumni"
            className="inline-flex items-center gap-2 min-h-11 rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Alumni Feed</span>
          </Link>
        </div>
      </div>
    );
  }

  const privacy = mergePrivacySettings(profile.privacy_settings);

  const showFullName = isFieldPublic(privacy, "full_name");
  const showUsername = isFieldPublic(privacy, "username");
  const showPicture = isFieldPublic(privacy, "profile_picture");
  const showEmail = isFieldPublic(privacy, "email") && Boolean(profile.email);
  const showContact =
    isFieldPublic(privacy, "contact_number") && Boolean(profile.contact_number);
  const showDob =
    isFieldPublic(privacy, "date_of_birth") &&
    Boolean(profile.date_of_birth || profile.birthday);
  const showSex = isFieldPublic(privacy, "sex") && Boolean(profile.sex);
  const showLocation = isFieldPublic(privacy, "location") && Boolean(profile.location);

  const showPrograms =
    isFieldPublic(privacy, "programs") &&
    Array.isArray(profile.programs) &&
    profile.programs.length > 0;
  const showGradYear =
    isFieldPublic(privacy, "graduation_year") && Boolean(profile.graduation_year);
  const showAwards =
    isFieldPublic(privacy, "academic_awards") && Boolean(profile.academic_awards);

  const showPosition =
    isFieldPublic(privacy, "current_position") && Boolean(profile.current_position);
  const showCompany =
    isFieldPublic(privacy, "company_name") && Boolean(profile.company_name);
  const showIndustry =
    isFieldPublic(privacy, "industry_category") && Boolean(profile.industry_category);
  const showWorkHistory =
    isFieldPublic(privacy, "work_experiences") &&
    Array.isArray(profile.work_experiences) &&
    profile.work_experiences.length > 0;

  const showSkills =
    isFieldPublic(privacy, "skills") &&
    Array.isArray(profile.skills) &&
    profile.skills.length > 0;
  const showCertificates =
    isFieldPublic(privacy, "certificates") &&
    Array.isArray(profile.certificates) &&
    profile.certificates.length > 0;
  const showAbout = isFieldPublic(privacy, "about_me") && Boolean(profile.about_me);
  const safeResumeUrl = sanitizeHttpUrl(profile.resume_url || profile.linkedin_url);
  const showResumeLink =
    (isFieldPublic(privacy, "resume_url") || isFieldPublic(privacy, "linkedin_url")) &&
    Boolean(safeResumeUrl);

  const displayName = showFullName
    ? profile.full_name
    : showUsername && (profile.username || profile.nickname)
      ? `@${profile.username || profile.nickname}`
      : "Verified Alumni";

  const hasContactDetails = showEmail || showContact || showDob || showSex || showLocation;
  const hasAcademicDetails = showPrograms || showGradYear || showAwards;

  return (
    <div className="max-w-4xl mx-auto px-6 pt-24 pb-12 space-y-6">
      <div>
        <Link
          href="/alumni"
          className="inline-flex items-center gap-2 text-sm font-semibold text-slate-700 hover:text-primary transition-colors min-h-10"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>Back to Alumni Feed</span>
        </Link>
      </div>

      {/* LinkedIn-style Header Card */}
      <section className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 overflow-hidden">
        <div className="h-32 md:h-40 bg-gradient-to-r from-primary via-blue-800 to-blue-600 relative">
          <div className="absolute inset-0 bg-black/15" />
        </div>

        <div className="px-6 md:px-8 pb-8">
          <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4 -mt-14 mb-4 relative z-10">
            {showPicture && profile.profile_picture ? (
              <button
                type="button"
                onClick={() => setShowPictureModal(true)}
                aria-label={`View enlarged profile picture of ${displayName}`}
                className="group relative w-28 h-28 rounded-full ring-4 ring-white shadow-md bg-white overflow-hidden cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
              >
                <Image
                  src={profile.profile_picture}
                  alt={displayName}
                  width={112}
                  height={112}
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                  unoptimized
                />
              </button>
            ) : (
              <div className="w-28 h-28 rounded-full bg-primary text-white flex items-center justify-center font-bold text-3xl ring-4 ring-white shadow-md">
                {getInitials(displayName)}
              </div>
            )}

            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-3 py-1 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Verified by Administrator – Information Confirmed.</span>
              </span>
              {showResumeLink && safeResumeUrl && (
                <a
                  href={safeResumeUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 transition-colors"
                >
                  <span>Resume Link</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              )}
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h1 className="text-2xl md:text-3xl font-bold text-slate-900 font-display">
                {displayName}
              </h1>
              {showFullName && showUsername && (profile.username || profile.nickname) && (
                <span className="text-sm text-slate-500 font-medium">
                  @{profile.username || profile.nickname}
                </span>
              )}
            </div>

            {(showPosition || showCompany) && (
              <p className="text-base text-slate-800 font-medium">
                {showPosition ? profile.current_position : ""}
                {showPosition && showCompany ? " at " : ""}
                {showCompany ? profile.company_name : ""}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 pt-1 text-sm text-slate-600">
              {showIndustry && profile.industry_category && (
                <span className="inline-flex items-center gap-1.5">
                  <Building2 className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span>{profile.industry_category}</span>
                </span>
              )}
              {showLocation && profile.location && (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span>{profile.location}</span>
                </span>
              )}
              {showGradYear && profile.graduation_year && (
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <GraduationCap className="w-4 h-4 text-slate-400" aria-hidden="true" />
                  <span>Class of {profile.graduation_year}</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* About Me */}
      {showAbout && profile.about_me && (
        <section className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 p-6 md:p-8">
          <h2 className="text-lg font-bold text-slate-900 font-display mb-3">About</h2>
          <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line max-w-prose">
            {profile.about_me}
          </p>
        </section>
      )}

      {/* Employment History */}
      {showWorkHistory && (
        <section className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 p-6 md:p-8">
          <div className="flex items-center gap-2 mb-5">
            <Briefcase className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 font-display">Experience</h2>
          </div>
          <div className="space-y-5">
            {profile.work_experiences.map((work, index) => (
              <div
                key={`${work.company_name}-${work.start_date}-${index}`}
                className="relative pl-5 border-l-2 border-slate-200 space-y-1"
              >
                <span className="absolute -left-[7px] top-1.5 w-3 h-3 rounded-full bg-blue-600 ring-4 ring-white" />
                <h3 className="font-semibold text-slate-900">{work.job_position}</h3>
                <p className="text-sm text-slate-700 font-medium">
                  {work.company_name}
                  {work.industry_category ? ` · ${work.industry_category}` : ""}
                </p>
                <p className="text-xs text-slate-500 tabular-nums">
                  {[work.start_date, work.end_date || "Present"].filter(Boolean).join(" – ")}
                </p>
                {work.description && (
                  <p className="text-sm text-slate-600 pt-1 leading-relaxed">
                    {work.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Academic Information */}
      {hasAcademicDetails && (
        <section className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 p-6 md:p-8">
          <div className="flex items-center gap-2 mb-4">
            <GraduationCap className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 font-display">Education</h2>
          </div>
          <div className="space-y-3">
            <p className="font-semibold text-slate-900">
              La Consolacion College Bacolod — ETEEAP
            </p>
            {showPrograms && (
              <div className="flex flex-wrap gap-2">
                {profile.programs.map((prog, idx) => (
                  <span
                    key={`${prog}-${idx}`}
                    className="bg-blue-50 text-blue-800 border border-blue-200 px-3 py-1 rounded-full text-xs font-semibold"
                  >
                    {prog}
                  </span>
                ))}
              </div>
            )}
            {showGradYear && profile.graduation_year && (
              <p className="text-sm text-slate-600 tabular-nums">
                Graduation Year: <span className="font-medium text-slate-900">{profile.graduation_year}</span>
              </p>
            )}
            {showAwards && profile.academic_awards && (
              <p className="text-sm text-slate-600 flex items-center gap-2">
                <Award className="w-4 h-4 text-amber-600 shrink-0" aria-hidden="true" />
                <span>{profile.academic_awards}</span>
              </p>
            )}
          </div>
        </section>
      )}

      {/* Skills */}
      {showSkills && (
        <section className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 p-6 md:p-8">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 font-display">Skills</h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {profile.skills.map((skill, idx) => (
              <span
                key={`${skill}-${idx}`}
                className="bg-slate-100 text-slate-800 border border-slate-200 px-3 py-1.5 rounded-full text-sm font-medium"
              >
                {skill}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Certifications & Trainings */}
      {showCertificates && (
        <section className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 p-6 md:p-8">
          <div className="flex items-center gap-2 mb-4">
            <Award className="w-5 h-5 text-primary" aria-hidden="true" />
            <h2 className="text-lg font-bold text-slate-900 font-display">
              Certifications &amp; Trainings
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {profile.certificates.map((cert, idx) => (
              <span
                key={`${cert}-${idx}`}
                className="bg-blue-50 text-blue-900 border border-blue-200 px-3 py-1.5 rounded-full text-sm font-medium"
              >
                {cert}
              </span>
            ))}
          </div>
        </section>
      )}

      {/* Public Contact & Personal Details */}
      {hasContactDetails && (
        <section className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/70 p-6 md:p-8">
          <h2 className="text-lg font-bold text-slate-900 font-display mb-4">
            Contact &amp; Personal Details
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            {showEmail && (
              <div className="flex items-center gap-2.5 text-slate-700 min-w-0">
                <Mail className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate">{profile.email}</span>
              </div>
            )}
            {showContact && profile.contact_number && (
              <div className="flex items-center gap-2.5 text-slate-700 tabular-nums min-w-0">
                <Phone className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="truncate">{profile.contact_number}</span>
              </div>
            )}
            {showLocation && profile.location && (
              <div className="flex items-center gap-2.5 text-slate-700 min-w-0">
                <MapPin className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span className="break-words min-w-0">{profile.location}</span>
              </div>
            )}
            {showDob && (profile.date_of_birth || profile.birthday) && (
              <div className="flex items-center gap-2.5 text-slate-700 tabular-nums">
                <Calendar className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>Date of Birth: {profile.date_of_birth || profile.birthday}</span>
              </div>
            )}
            {showSex && profile.sex && (
              <div className="flex items-center gap-2.5 text-slate-700">
                <User className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                <span>{profile.sex}</span>
              </div>
            )}
          </div>
        </section>
      )}
      {/* Enlarged Profile Picture Lightbox Modal */}
      {showPictureModal && showPicture && profile.profile_picture && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Profile picture of ${displayName}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-xs p-4"
          onClick={() => setShowPictureModal(false)}
        >
          <button
            type="button"
            onClick={() => setShowPictureModal(false)}
            aria-label="Close enlarged profile picture"
            className="absolute top-4 right-4 inline-flex items-center gap-1.5 rounded-full bg-white/15 hover:bg-white/25 text-white px-4 py-2 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <X className="w-4 h-4" aria-hidden="true" />
            <span>Close</span>
          </button>
          <div
            className="relative max-w-3xl max-h-[85vh] flex flex-col items-center gap-3"
            onClick={(e) => e.stopPropagation()}
          >
            <Image
              src={profile.profile_picture}
              alt={displayName}
              width={720}
              height={720}
              className="max-w-full max-h-[78vh] w-auto h-auto rounded-2xl object-contain shadow-2xl bg-white"
              unoptimized
            />
            <p className="text-sm font-medium text-white/90">{displayName}</p>
          </div>
        </div>
      )}
    </div>
  );
}
