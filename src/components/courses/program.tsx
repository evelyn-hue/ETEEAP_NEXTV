"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import imgSrc from "@/config/img_src.json";
import Image from "next/image";
import { useAuth } from "@/context/AuthContext";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Reveal from "@/components/shared/Reveal";

const programImages: Record<string, string> = {
  "Bachelor of Arts in English Language Studies": imgSrc.art || "/arts.png",
  "Bachelor of Science in Business Administration - Human Resource Management":
    imgSrc.hrm || "/hrm.png",
  "Bachelor of Science in Business Administration - Marketing Management":
    imgSrc.mm || "/mm.png",
  "Bachelor of Science in Hospitality Management": imgSrc.hm || "/hm.png",
};

const programs = [
  {
    name: "Bachelor of Arts in English Language Studies",
    description:
      "The Bachelor of Arts in English Language Studies is a comprehensive program designed to develop advanced proficiency in the English language while fostering critical thinking, effective communication, and cultural awareness. Students will explore the intricacies of linguistics, literature, and language pedagogy, gaining a deep understanding of how language shapes thought, culture, and society.",
    link: "/courses/BAELS",
    apply: "/form?program=Bachelor of Arts in English Language Studies",
  },
  {
    name: "Bachelor of Science in Business Administration - Human Resource Management",
    description:
      "The Bachelor of Science in Business Administration with a specialization in Human Resource Management prepares students to become strategic leaders in workforce development and organizational success. This program delves into the core principles of human capital management, covering essential areas such as recruitment, employee relations, performance management, and workplace diversity.",
    link: "/courses/BSBA-HRM",
    apply:
      "/form?program=Bachelor of Science in Business Administration - Human Resource Management",
  },
  {
    name: "Bachelor of Science in Business Administration - Marketing Management",
    description:
      "The Bachelor of Science in Business Administration with a focus on Marketing Management equips students with the strategic acumen and creative skills needed to thrive in the fast-paced world of marketing and brand management. This program covers fundamental marketing principles, including market research, consumer behavior, branding, and digital marketing strategies.",
    link: "/courses/BSBA-MM",
    apply:
      "/form?program=Bachelor of Science in Business Administration - Marketing Management",
  },
  {
    name: "Bachelor of Science in Hospitality Management",
    description:
      "The Bachelor of Science in Hospitality Management offers a dynamic education tailored for those passionate about creating exceptional guest experiences in the tourism and hospitality industry. This program provides a comprehensive understanding of hotel operations, restaurant management, event planning, and tourism development.",
    link: "/courses/BSHM",
    apply: "/form?program=Bachelor of Science in Hospitality Management",
  },
];

const staff = [
  { name: "Renell L. Bruma, MBA-HRM, CHRA", image: imgSrc.bruma || "/Bruma.jpg" },
  { name: "Ellen Glice Sesante", image: imgSrc.ellen || "/ellen.jpg" },
];

export default function Program() {
  const router = useRouter();
  const { email, loading: authLoading, applicant_status, isLoggedIn, role } = useAuth();
  const [checkingApplication, setCheckingApplication] = useState(true);
  const [hasSubmittedApplication, setHasSubmittedApplication] = useState(false);
  const [isAlumni, setIsAlumni] = useState(false);

  useEffect(() => {
    if (authLoading) return;
    if (!email) {
      setHasSubmittedApplication(false);
      setIsAlumni(false);
      setCheckingApplication(false);
      return;
    }
    if (role === "alumni") {
      setIsAlumni(true);
      setHasSubmittedApplication(false);
      setCheckingApplication(false);
      return;
    }
    const normalizedStatus = String(applicant_status || "").trim().toLowerCase();
    const blockedStatuses = [
      "submitted",
      "under review",
      "accepted",
      "approved",
      "pending",
      "in progress",
    ];
    setHasSubmittedApplication(blockedStatuses.includes(normalizedStatus));
    fetch("/services/supabase/alumni_profiles/retrieve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email }),
    })
      .then((r) => r.json())
      .then((data) => {
        const profiles = Array.isArray(data) ? data : data.data || [];
        const hasActive = profiles.some(
          (p: { verification_status?: string }) =>
            String(p.verification_status ?? "").toLowerCase() !== "rejected",
        );
        setIsAlumni(hasActive);
      })
      .catch(() => setIsAlumni(false))
      .finally(() => setCheckingApplication(false));
  }, [authLoading, email, applicant_status]);

  return (
    <div className="pt-14">
      {/* Hero */}
      <section className="relative flex h-64 w-full items-center justify-center overflow-hidden bg-primary md:h-80">
        <div className="absolute inset-0 bg-black/40" />
        <div className="relative z-10 px-6 text-center">
          <SectionEyebrow className="text-center text-blue-200">
            Programs
          </SectionEyebrow>
          <h1 className="font-display text-4xl font-bold tracking-[-0.025em] text-white md:text-5xl">
            Program Offerings
          </h1>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-20 px-6 py-20">
        {/* Program Cards */}
        <Reveal>
          <section>
            <SectionEyebrow className="text-center">Our Programs</SectionEyebrow>
            <SectionHeading level="h2" className="mb-12 text-center">
              Choose Your Path
            </SectionHeading>
            {(hasSubmittedApplication || isAlumni) && !checkingApplication ? (
              <p
                role="status"
                className="mx-auto mb-8 max-w-2xl rounded-xl border border-blue-200 bg-blue-50 px-4 py-3 text-center text-sm text-blue-900"
              >
                {hasSubmittedApplication
                  ? "You already have an active application under your account. You can apply again only if your current application is rejected."
                  : "You are already a registered ETEEAP alumni member."}
              </p>
            ) : null}

            <div className="grid gap-10 md:grid-cols-2">
              {programs.map((program, index) => (
                <article
                  key={index}
                  className="group relative flex min-h-96 flex-col overflow-hidden rounded-2xl shadow-lg transition-all duration-300 hover:-translate-y-0.5 hover:shadow-xl"
                >
                  <div className="relative h-48 w-full shrink-0 overflow-hidden bg-slate-200">
                    <Image
                      src={
                        programImages[program.name] ||
                        programImages["Bachelor of Arts in English Language Studies"]
                      }
                      alt={program.name}
                      fill
                      className="object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="relative flex flex-1 flex-col justify-between bg-primary p-6">
                    <div className="absolute inset-0 bg-black/45 transition-colors duration-300 group-hover:bg-black/35" />
                    <div className="relative z-10">
                      <h3 className="mb-2 text-xl font-bold text-white leading-snug">
                        {program.name}
                      </h3>
                      <p className="max-w-prose text-sm leading-relaxed text-slate-100 line-clamp-2">
                        {program.description}
                      </p>
                    </div>
                    <div className="relative z-10 mt-6 flex flex-wrap gap-3">
                      <Link
                        href={program.link}
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:bg-blue-700"
                      >
                        Learn More
                      </Link>
                      <button
                        type="button"
                        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-emerald-600 px-6 py-2.5 text-sm font-semibold text-white shadow-md transition-colors hover:bg-emerald-700 cursor-pointer disabled:cursor-not-allowed disabled:bg-slate-400 disabled:hover:bg-slate-400"
                        disabled={
                          checkingApplication || hasSubmittedApplication || isAlumni
                        }
                        title={
                          hasSubmittedApplication
                            ? "You already applied for this account."
                            : isAlumni
                              ? "You are already an alumni member."
                              : undefined
                        }
                        onClick={() => {
                          if (!email || !isLoggedIn) {
                            router.push(
                              `/auth/signin?next=${encodeURIComponent(program.apply)}`,
                            );
                            return;
                          }
                          router.push(program.apply);
                        }}
                      >
                        {checkingApplication
                          ? "Checking..."
                          : hasSubmittedApplication
                            ? "Already Applied"
                            : isAlumni
                              ? "Already an Alumni"
                              : "Apply"}
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </Reveal>

        {/* Coordinators */}
        <Reveal>
          <section className="bg-section-warm rounded-2xl p-10 text-center md:p-12">
            <SectionEyebrow className="text-center">Team</SectionEyebrow>
            <SectionHeading level="h2" className="text-center">
              Program Coordinators
            </SectionHeading>
            <div className="mt-8 flex flex-col justify-center gap-12 md:flex-row">
              {staff.map((member, index) => (
                <div
                  key={index}
                  className="flex flex-col items-center transition-transform duration-200 hover:-translate-y-1"
                >
                  <Image
                    src={member.image}
                    alt={member.name}
                    width={96}
                    height={96}
                    className="mb-3 h-24 w-24 rounded-full object-cover shadow-md"
                  />
                  <span className="text-lg font-semibold text-primary">
                    {member.name}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </Reveal>
      </div>
    </div>
  );
}
