"use client";

import Image from "next/image";
import ApplyButton from "./apply-button";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Reveal from "@/components/shared/Reveal";

type CourseDetailLayoutProps = {
  programName: string;
  heroImage: string;
  overviewText: string;
};

const defaultSkills = [
  "Critical thinking and problem-solving",
  "Professional communication and presentation",
  "Leadership and team management",
  "Strategic planning and analysis",
  "Technical expertise in your field",
  "Project management and execution",
  "Research and innovation methodologies",
  "Ethical decision-making and professionalism",
];

export default function CourseDetailLayout({
  programName,
  heroImage,
  overviewText,
}: CourseDetailLayoutProps) {
  const formQuery = `/form?program=${encodeURIComponent(programName)}`;

  return (
    <div className="min-h-screen pt-14">
      <section className="relative flex h-72 w-full items-center justify-center overflow-hidden">
        <Image
          src={heroImage}
          alt={programName}
          fill
          priority
          className="object-cover"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-black/60" />
        <h1 className="relative z-10 px-6 text-center font-display text-3xl font-bold tracking-[-0.025em] text-white sm:text-4xl max-w-4xl">
          {programName}
        </h1>
      </section>

      <div className="mx-auto max-w-6xl space-y-16 px-6 py-16">
        <Reveal>
          <section>
            <SectionEyebrow>Overview</SectionEyebrow>
            <SectionHeading>About the Program</SectionHeading>
            <div className="rounded-2xl border-l-4 border-blue-600 bg-white p-8 shadow-sm ring-1 ring-slate-200/30">
              <p className="max-w-prose text-lg leading-relaxed text-slate-700">
                {overviewText}
              </p>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section>
            <SectionEyebrow>Benefits &amp; Career</SectionEyebrow>
            <SectionHeading>What You Gain</SectionHeading>
            <div className="mt-6 grid gap-8 md:grid-cols-2">
              <div className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200/30 transition-shadow duration-300 hover:shadow-xl">
                <div className="mb-4 flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100">
                    <span className="text-2xl font-bold text-blue-700 text-trim" aria-hidden="true">
                      +
                    </span>
                  </div>
                  <h3 className="text-2xl font-bold text-blue-700">Benefits</h3>
                </div>
                <ul className="space-y-3 text-slate-700">
                  <li className="flex items-start gap-3">
                    <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                    <span>Comprehensive curriculum designed by industry experts</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                    <span>Hands-on training and practical experience in your field</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                    <span>Network with professionals and peer students</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                    <span>Earn recognized credentials valued by employers</span>
                  </li>
                </ul>
              </div>

              <div className="rounded-2xl bg-white p-8 shadow-sm ring-1 ring-slate-200/30 transition-shadow duration-300 hover:shadow-xl">
                <div className="mb-4 flex items-center gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-blue-100">
                    <span className="text-2xl font-bold text-blue-700 text-trim" aria-hidden="true">
                      +
                    </span>
                  </div>
                  <h3 className="text-2xl font-bold text-blue-700">
                    Career Opportunities
                  </h3>
                </div>
                <ul className="space-y-3 text-slate-700">
                  <li className="flex items-start gap-3">
                    <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                    <span>Positions in leading organizations and companies</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                    <span>Opportunities for career advancement and specialization</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                    <span>Competitive salaries and benefits packages</span>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                    <span>Potential for entrepreneurship and independent practice</span>
                  </li>
                </ul>
              </div>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section>
            <SectionEyebrow>Skills</SectionEyebrow>
            <SectionHeading level="h3">Skills You Will Learn</SectionHeading>
            <div className="rounded-2xl bg-linear-to-r from-blue-50 to-blue-100 p-8 shadow-sm ring-1 ring-slate-200/30">
              <div className="grid gap-4 md:grid-cols-2">
                {defaultSkills.map((skill, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-white p-4 shadow-sm transition-shadow duration-200 hover:shadow-md"
                  >
                    <p className="flex items-center font-semibold text-slate-800">
                      <span className="mr-3 font-bold text-blue-600" aria-hidden="true">
                        -
                      </span>
                      {skill}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </section>
        </Reveal>

        <Reveal>
          <section className="rounded-2xl bg-linear-to-r from-blue-600 to-blue-800 p-10 text-center text-white shadow-xl md:p-12">
            <SectionHeading className="text-center text-white">
              Ready to Apply?
            </SectionHeading>
            <p className="mx-auto mb-8 max-w-2xl text-xl leading-relaxed text-blue-100">
              Take the first step towards your future in {programName}
            </p>
            <ApplyButton href={formQuery} programName={programName} />
          </section>
        </Reveal>

        <Reveal>
          <section>
            <SectionEyebrow>Requirements</SectionEyebrow>
            <SectionHeading level="h3">Before You Apply</SectionHeading>
            <div className="rounded-2xl border-l-4 border-blue-600 bg-white p-8 shadow-sm ring-1 ring-slate-200/30">
              <ul className="max-w-prose space-y-2 text-sm text-slate-700">
                <li className="flex items-start gap-3">
                  <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                  <span>Letter of Intent addressed to the ETEEAP Coordinator</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                  <span>Detailed Resume/Curriculum Vitae</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                  <span>Formal Picture (white background, recent)</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                  <span>Recommendation letter from immediate superior</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                  <span>
                    Original school credentials (whichever is applicable):
                    <ul className="ml-6 mt-2 space-y-1">
                      <li>- High School diploma and Form 138-A or PEPT documents</li>
                      <li>- Transcript of Records with Honorable Dismissal</li>
                    </ul>
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="font-bold text-blue-600" aria-hidden="true">-</span>
                  <span>
                    Photocopies / Scanned Copies of the Following:
                    <ul className="ml-6 mt-2 space-y-1">
                      <li>- PSA/NSO Authenticated Birth Certificate</li>
                      <li>- Marriage Certificate (for female applicants, if applicable)</li>
                      <li>
                        - Certificate of Employment with Job Description (from past
                        to present employers)
                      </li>
                      <li>- NBI Clearance</li>
                      <li>- Business Registration Certificate (if business owner)</li>
                      <li>
                        - Certificates of seminars, trainings, workshops,
                        conferences attended
                      </li>
                      <li>- Certificates of recognitions and awards received</li>
                      <li>- Certificates of relevant professional exams passed</li>
                    </ul>
                  </span>
                </li>
              </ul>
            </div>
          </section>
        </Reveal>
      </div>
    </div>
  );
}
