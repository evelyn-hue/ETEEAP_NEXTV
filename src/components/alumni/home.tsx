"use client";

import { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/context/AuthContext";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, Briefcase, GraduationCap, MapPin } from "lucide-react";
import Fetch_to from "@/utilities/Fetch_to";
import StaggerContainer from "@/components/shared/StaggerContainer";
import StaggerItem from "@/components/shared/StaggerItem";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Reveal from "@/components/shared/Reveal";
import Combobox from "@/components/shared/Combobox";
import Skeleton, { CardGridSkeleton } from "@/components/shared/Skeleton";
import { supportedPrograms } from "@/lib/programs";
import {
  type AlumniProfile,
  GRADUATION_YEAR_OPTIONS,
  isFieldPublic,
  mergePrivacySettings,
  normalizeVerificationStatus,
} from "@/lib/alumni";

function getLastNameSortKey(person: AlumniProfile): string {
  const explicitLast = (person.last_name ?? "").trim();
  if (explicitLast) return explicitLast.toLowerCase();
  const full = (person.full_name ?? "").trim();
  if (full) {
    const parts = full.split(/\s+/).filter(Boolean);
    if (parts.length > 0) {
      return parts[parts.length - 1].toLowerCase();
    }
  }
  return (person.first_name ?? person.username ?? "").trim().toLowerCase();
}

export default function AlumniFeedPage() {
  const {
    email: authEmail,
    profilePicture: authProfilePicture,
    role: authRole,
    isAdmin,
    loading: authLoading,
  } = useAuth();
  const [alumni, setAlumni] = useState<AlumniProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasExistingAlumni, setHasExistingAlumni] = useState(false);
  const [myProfile, setMyProfile] = useState<AlumniProfile | null>(null);
  const [checkingAlumniStatus, setCheckingAlumniStatus] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedProgram, setSelectedProgram] = useState("");
  const [selectedYear, setSelectedYear] = useState("");
  const [sortOrder, setSortOrder] = useState<"last_asc" | "last_desc" | "first_asc" | "first_desc">("last_asc");
  const [fetchError, setFetchError] = useState("");

  useEffect(() => {
    if (authLoading) return;
    if (!authEmail) {
      setCheckingAlumniStatus(false);
      return;
    }
    const checkExisting = async () => {
      try {
        const result = await Fetch_to("/services/supabase/alumni_profiles/retrieve", {
          email: authEmail,
        });
        if (result.success) {
          const data: AlumniProfile[] = Array.isArray(result.data)
            ? result.data
            : result.data?.data || [];
          const active = data.find(
            (p) => normalizeVerificationStatus(p.verification_status) !== "rejected"
          );
          setMyProfile(active ?? null);
          setHasExistingAlumni(Boolean(active));
        }
      } catch {
        // non-critical
      } finally {
        setCheckingAlumniStatus(false);
      }
    };
    checkExisting();
  }, [authEmail, authLoading]);

  useEffect(() => {
    const fetchAlumni = async () => {
      setLoading(true);
      setFetchError("");
      try {
        const result = await Fetch_to("/services/supabase/alumni_profiles/retrieve-all", {});
        const alumniData: AlumniProfile[] = result.data?.data || result.data || [];
        if (result.success && Array.isArray(alumniData)) {
          const verifiedPublic = alumniData.filter(
            (person) =>
              normalizeVerificationStatus(person.verification_status) === "verified" &&
              person.visibility !== "private"
          );
          setAlumni(verifiedPublic);
        } else {
          setFetchError("Unable to load alumni directory right now.");
        }
      } catch (error) {
        console.error("Error fetching alumni:", error);
        setFetchError("Unable to load alumni directory right now.");
      } finally {
        setLoading(false);
      }
    };
    fetchAlumni();
  }, []);

  const filteredAlumni = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return alumni.filter((person) => {
      const privacy = mergePrivacySettings(person.privacy_settings);

      const searchableValues: string[] = [];
      if (isFieldPublic(privacy, "full_name") && person.full_name) {
        searchableValues.push(person.full_name);
      }
      if (isFieldPublic(privacy, "username") && (person.username || person.nickname)) {
        searchableValues.push(person.username || person.nickname || "");
      }
      if (isFieldPublic(privacy, "current_position") && person.current_position) {
        searchableValues.push(person.current_position);
      }
      if (isFieldPublic(privacy, "company_name") && person.company_name) {
        searchableValues.push(person.company_name);
      }
      if (isFieldPublic(privacy, "industry_category") && person.industry_category) {
        searchableValues.push(person.industry_category);
      }

      const matchesSearch =
        !q || searchableValues.some((val) => val.toLowerCase().includes(q));

      const publicPrograms = isFieldPublic(privacy, "programs") ? person.programs : [];
      const matchesProgram =
        !selectedProgram || publicPrograms.includes(selectedProgram);

      const publicYear = isFieldPublic(privacy, "graduation_year")
        ? person.graduation_year
        : null;
      const matchesYear = !selectedYear || publicYear === selectedYear;

      return matchesSearch && matchesProgram && matchesYear;
    }).sort((a, b) => {
      const firstA = (a.first_name ?? a.full_name ?? "").trim();
      const firstB = (b.first_name ?? b.full_name ?? "").trim();
      if (sortOrder === "first_asc" || sortOrder === "first_desc") {
        const cmp = firstA.localeCompare(firstB, undefined, { sensitivity: "base" });
        if (cmp !== 0) return sortOrder === "first_asc" ? cmp : -cmp;
        const lastCmp = getLastNameSortKey(a).localeCompare(getLastNameSortKey(b), undefined, {
          sensitivity: "base",
        });
        return sortOrder === "first_asc" ? lastCmp : -lastCmp;
      }
      const lastCmp = getLastNameSortKey(a).localeCompare(getLastNameSortKey(b), undefined, {
        sensitivity: "base",
      });
      if (lastCmp !== 0) return sortOrder === "last_asc" ? lastCmp : -lastCmp;
      const firstCmp = firstA.localeCompare(firstB, undefined, { sensitivity: "base" });
      return sortOrder === "last_asc" ? firstCmp : -firstCmp;
    });
  }, [alumni, searchQuery, selectedProgram, selectedYear, sortOrder]);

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

  return (
    <div>
      <section className="relative w-full h-64 md:h-72 flex items-center justify-center overflow-hidden bg-primary">
        <div className="absolute inset-0 bg-black/40" />
        <div className="relative z-10 text-center px-6">
          <SectionEyebrow className="text-white/85">Community</SectionEyebrow>
          <h1 className="text-4xl md:text-5xl font-bold text-white font-display tracking-[-0.025em]">
            Alumni Feed
          </h1>
          <p className="text-white/85 mt-4 max-w-prose mx-auto">
            Verified alumni profiles from our growing community
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-6 py-20 space-y-8">
        <Reveal>
          <div className="bg-white rounded-xl shadow-sm ring-1 ring-slate-200/30 p-6">
            <SectionEyebrow>Get Connected</SectionEyebrow>
            <SectionHeading className="mb-4">Alumni Community</SectionHeading>
            {checkingAlumniStatus || authLoading ? (
              <Skeleton className="mt-2 h-11 w-48 rounded-lg" />
            ) : authEmail && authRole === "applicant" && !isAdmin ? (
              <Link
                href="/myprofile"
                className="inline-flex min-h-11 items-center mt-2 bg-slate-800 text-white px-4 py-2 rounded-lg hover:bg-slate-900 transition-colors font-medium"
              >
                Go to Applicant Profile
              </Link>
            ) : hasExistingAlumni ? (
              myProfile &&
              myProfile.is_graduate &&
              !(myProfile.work_experiences && myProfile.work_experiences.length > 0) ? (
                <Link
                  href="/alumni/alumniform"
                  className="inline-flex min-h-11 items-center mt-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  Complete Your Alumni Profile
                </Link>
              ) : (
                <Link
                  href="/alumni/alumniform"
                  className="inline-flex min-h-11 items-center mt-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
                >
                  Edit Alumni Profile
                </Link>
              )
            ) : authEmail ? (
              <Link
                href="/alumni/alumniform"
                className="inline-flex min-h-11 items-center mt-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Create Your Alumni Profile
              </Link>
            ) : (
              <Link
                href="/auth/signin?next=/alumni/alumniform"
                className="inline-flex min-h-11 items-center mt-2 bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 transition-colors font-medium"
              >
                Sign In to Create Alumni Profile
              </Link>
            )}
          </div>
        </Reveal>

        <Reveal>
          <search
            aria-label="Search and filter alumni"
            className="block bg-section-warm rounded-xl shadow-sm ring-1 ring-slate-200/30 p-6"
          >
            <SectionEyebrow>Filter</SectionEyebrow>
            <SectionHeading level="h3">Search Alumni</SectionHeading>
            <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,1fr)_minmax(180px,220px)_minmax(160px,190px)_minmax(175px,215px)] mt-4">
              <div>
                <label htmlFor="alumni-search" className="sr-only">
                  Search alumni by name
                </label>
                <input
                  id="alumni-search"
                  type="search"
                  className="w-full min-h-11 border border-slate-300 rounded-lg px-4 py-2 bg-white text-slate-900 placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                  placeholder="Search alumni by name"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Combobox
                label="Program filter"
                options={[...supportedPrograms]}
                value={selectedProgram}
                onChange={setSelectedProgram}
                placeholder="All programs"
                emptyOptionLabel="All programs"
              />
              <Combobox
                label="Graduation year filter"
                options={GRADUATION_YEAR_OPTIONS}
                value={selectedYear}
                onChange={setSelectedYear}
                placeholder="All graduation years"
                emptyOptionLabel="All graduation years"
              />
              <div>
                <label htmlFor="alumni-sort-order" className="sr-only">
                  Sort alumni by name
                </label>
                <select
                  id="alumni-sort-order"
                  value={sortOrder}
                  onChange={(e) =>
                    setSortOrder(
                      e.target.value as "last_asc" | "last_desc" | "first_asc" | "first_desc"
                    )
                  }
                  className="w-full min-h-11 border border-slate-300 rounded-lg px-3 py-2 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                >
                  <option value="last_asc">Sort: Last Name (A–Z)</option>
                  <option value="last_desc">Sort: Last Name (Z–A)</option>
                  <option value="first_asc">Sort: First Name (A–Z)</option>
                  <option value="first_desc">Sort: First Name (Z–A)</option>
                </select>
              </div>
            </div>
            {(searchQuery || selectedProgram || selectedYear) && (
              <div className="border-t border-slate-200 pt-4 mt-6 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-slate-700">Active Filters:</span>
                  {searchQuery && (
                    <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">
                      Search: {searchQuery}
                    </span>
                  )}
                  {selectedProgram && (
                    <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm">
                      {selectedProgram}
                    </span>
                  )}
                  {selectedYear && (
                    <span className="bg-blue-100 text-blue-800 px-3 py-1 rounded-full text-sm tabular-nums">
                      {selectedYear}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedProgram("");
                    setSelectedYear("");
                  }}
                  className="text-sm font-medium text-blue-700 hover:text-blue-900 min-h-11 px-2"
                >
                  Clear filters
                </button>
              </div>
            )}
          </search>
        </Reveal>

        {loading ? (
          <CardGridSkeleton cards={6} />
        ) : fetchError ? (
          <div role="alert" className="text-center py-12 bg-white rounded-xl ring-1 ring-red-200">
            <p className="text-red-700 font-medium">{fetchError}</p>
          </div>
        ) : filteredAlumni.length === 0 ? (
          <div className="text-center py-12 bg-white rounded-xl ring-1 ring-slate-200/50">
            <p className="text-slate-600">No alumni profiles found matching your criteria.</p>
          </div>
        ) : (
          <div>
            <div className="text-sm text-slate-600 mb-6 tabular-nums">
              Showing {filteredAlumni.length} of {alumni.length} verified alumni
            </div>
            <StaggerContainer className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredAlumni.map((person) => {
                const privacy = mergePrivacySettings(person.privacy_settings);
                const showName = isFieldPublic(privacy, "full_name");
                const showUsername = isFieldPublic(privacy, "username");
                const showPicture = isFieldPublic(privacy, "profile_picture");
                const showPosition = isFieldPublic(privacy, "current_position");
                const showCompany = isFieldPublic(privacy, "company_name");
                const showYear = isFieldPublic(privacy, "graduation_year");
                const showPrograms = isFieldPublic(privacy, "programs");
                const showLocation = isFieldPublic(privacy, "location");

                const displayName = showName
                  ? person.full_name
                  : showUsername && (person.username || person.nickname)
                    ? `@${person.username || person.nickname}`
                    : "Verified Alumni";

                const isCurrentUser =
                  authEmail &&
                  person.email &&
                  authEmail.toLowerCase().trim() === person.email.toLowerCase().trim();
                const avatarSrc = showPicture
                  ? person.profile_picture || (isCurrentUser ? authProfilePicture : undefined)
                  : undefined;

                const profileIdentifier = person.id || person.username || "";

                return (
                  <StaggerItem key={profileIdentifier || person.full_name}>
                    <Link
                      href={`/alumni/${encodeURIComponent(profileIdentifier)}`}
                      className="group block h-full bg-white rounded-xl shadow-sm ring-1 ring-slate-200/60 hover:ring-blue-300 hover:shadow-md transition-all p-5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-600"
                    >
                      <div className="flex items-start gap-4">
                        {avatarSrc ? (
                          <Image
                            src={avatarSrc}
                            alt={displayName}
                            width={56}
                            height={56}
                            className="w-14 h-14 rounded-full object-cover shrink-0 ring-1 ring-slate-200"
                            unoptimized
                          />
                        ) : (
                          <div className="w-14 h-14 rounded-full bg-primary text-white flex items-center justify-center font-bold text-lg shrink-0">
                            {getInitials(displayName)}
                          </div>
                        )}
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-2">
                            <h2 className="font-bold text-primary truncate group-hover:text-blue-700 transition-colors">
                              {displayName}
                            </h2>
                            <ArrowUpRight
                              className="w-4 h-4 text-slate-400 group-hover:text-blue-600 shrink-0 mt-0.5 transition-colors"
                              aria-hidden="true"
                            />
                          </div>
                          {showName && showUsername && (person.username || person.nickname) && (
                            <p className="text-xs text-slate-500 truncate">
                              @{person.username || person.nickname}
                            </p>
                          )}
                          {(showPosition || showCompany) &&
                            (person.current_position || person.company_name) && (
                              <p className="text-sm text-slate-700 mt-1.5 line-clamp-1 flex items-center gap-1.5">
                                <Briefcase
                                  className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                  aria-hidden="true"
                                />
                                <span className="truncate">
                                  {showPosition && person.current_position
                                    ? person.current_position
                                    : ""}
                                  {showPosition &&
                                  person.current_position &&
                                  showCompany &&
                                  person.company_name
                                    ? " · "
                                    : ""}
                                  {showCompany && person.company_name ? person.company_name : ""}
                                </span>
                              </p>
                            )}
                          {showPrograms && person.programs && person.programs.length > 0 && (
                            <p className="text-xs text-slate-600 mt-1 line-clamp-1 flex items-center gap-1.5">
                              <GraduationCap
                                className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">
                                {person.programs[0]}
                                {showYear && person.graduation_year
                                  ? ` (${person.graduation_year})`
                                  : ""}
                              </span>
                            </p>
                          )}
                          {!(showPrograms && person.programs?.length) && showYear && person.graduation_year && (
                            <p className="text-xs text-slate-500 mt-1 tabular-nums">
                              Class of {person.graduation_year}
                            </p>
                          )}
                          {showLocation && person.location && (
                            <p className="text-xs text-slate-500 mt-1 truncate flex items-center gap-1.5">
                              <MapPin
                                className="w-3.5 h-3.5 text-slate-400 shrink-0"
                                aria-hidden="true"
                              />
                              <span className="truncate">{person.location}</span>
                            </p>
                          )}
                        </div>
                      </div>
                    </Link>
                  </StaggerItem>
                );
              })}
            </StaggerContainer>
          </div>
        )}
      </div>
    </div>
  );
}
