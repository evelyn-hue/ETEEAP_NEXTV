"use client";

import imgSrc from "@/config/img_src.json";
import Image from "next/image";
import Link from "next/link";
import {
  Clock,
  Award,
  Users,
  GraduationCap,
  Briefcase,
  ChevronDown,
} from "lucide-react";
import Reveal from "@/components/shared/Reveal";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import StaggerContainer from "@/components/shared/StaggerContainer";
import StaggerItem from "@/components/shared/StaggerItem";

const features = [
  {
    icon: Clock,
    title: "Fast Degree Completion",
    desc: "Earn your baccalaureate degree within a 10-month period.",
  },
  {
    icon: Award,
    title: "Competency-Based Assessment",
    desc: "Recognize prior learning through tests, interviews, and practical evaluations.",
  },
  {
    icon: Users,
    title: "Flexible Schedule",
    desc: "Saturday classes make it convenient for working adults.",
  },
  {
    icon: GraduationCap,
    title: "Recognized Programs",
    desc: "Offered in Business, Liberal Arts, and Hospitality, accredited by CHED.",
  },
  {
    icon: Briefcase,
    title: "Career Advancement",
    desc: "Enhance your skills and professional opportunities with a recognized degree.",
  },
];

const qualifications = [
  { title: "Age Requirement", desc: "At least 23 years old" },
  {
    title: "Education",
    desc: "High school graduate or PEPT equivalent to 1st-year college",
  },
  {
    title: "Experience",
    desc: "At least 5 years relevant work experience",
  },
];

export default function Banner() {
  return (
    <>
      {/* Hero Section — full-viewport campus photo */}
      <section className="relative flex min-h-dvh items-center justify-center overflow-hidden pt-16">
        <Image
          src={imgSrc.heroImage}
          alt="LCC Bacolod Campus"
          fill
          className="object-cover"
          priority
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-black/55" />
        <div className="relative z-10 mx-4 max-w-2xl sm:mx-6">
          <div className="rounded-2xl border border-blue-300/25 bg-black/35 p-7 text-center shadow-2xl backdrop-blur-md sm:p-10">
            <p className="text-eyebrow text-trim mb-4 text-blue-200">
              LCC Bacolod ETEEAP
            </p>
            <h1 className="font-display text-4xl font-bold leading-[1.1] tracking-[-0.025em] text-white text-balance md:text-6xl mb-4">
              Your Experience.
              <br />
              <span className="text-blue-300">Your Degree.</span>
            </h1>
            <p className="tabular-nums mx-auto mb-8 max-w-prose text-lg leading-relaxed text-white/90 md:text-xl">
              Earn your college degree in just 10 months by recognizing your work
              experience and prior learning.
            </p>
            <Link
              href="/courses"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-600 px-8 py-3 text-lg font-semibold text-white transition-colors hover:bg-blue-700 shadow-lg"
            >
              Apply Now
            </Link>
          </div>
        </div>
        <a
          href="#about-eteeap"
          aria-label="Scroll to About the Program"
          className="absolute bottom-[max(1.5rem,env(safe-area-inset-bottom,0px))] left-1/2 -translate-x-1/2 inline-flex h-11 w-11 items-center justify-center rounded-full text-white/75 hover:bg-white/10 hover:text-white transition-colors"
        >
          <ChevronDown className="h-6 w-6" aria-hidden="true" />
        </a>
      </section>

      {/* About Section */}
      <Reveal>
        <section id="about-eteeap" className="bg-white py-20">
          <div className="mx-auto max-w-4xl px-6 text-center">
            <SectionEyebrow className="text-center">About the Program</SectionEyebrow>
            <SectionHeading className="text-center">What is ETEEAP?</SectionHeading>
            <p className="tabular-nums mx-auto max-w-prose text-lg leading-relaxed text-slate-700">
              The Expanded Tertiary Education Equivalency and Accreditation Program
              (ETEEAP) provides an opportunity for working adults to earn a
              baccalaureate degree in just 10 months through recognition of prior
              learning and work experience. Deputized Higher Education Institutions,
              like LCC Bacolod, conduct competency-based assessments to award
              appropriate degrees.
            </p>
            <Link
              href="/overview"
              className="mt-6 inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-4 py-2 font-semibold text-blue-600 hover:bg-blue-50 hover:text-blue-700 transition-colors"
            >
              Learn more about ETEEAP &rarr;
            </Link>
          </div>
        </section>
      </Reveal>

      {/* Why Choose ETEEAP — bento grid */}
      <section className="bg-section-warm py-20">
        <div className="mx-auto max-w-6xl px-6">
          <Reveal>
            <SectionEyebrow className="text-center">Why Choose ETEEAP</SectionEyebrow>
            <SectionHeading className="text-center mb-12">
              Five Reasons to Apply
            </SectionHeading>
          </Reveal>
          <StaggerContainer className="grid auto-rows-fr grid-cols-1 gap-6 md:grid-cols-3">
            {features.map((f, i) => {
              const isTall = i === 0;
              return (
                <StaggerItem
                  key={i}
                  className={isTall ? "md:row-span-2 flex" : "flex"}
                >
                  <div className="group flex w-full flex-col justify-center rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/40 transition-all hover:-translate-y-0.5 hover:shadow-lg">
                    <f.icon
                      className="mb-4 h-8 w-8 text-blue-600 transition-transform duration-200 group-hover:scale-110"
                      aria-hidden="true"
                    />
                    <h3 className="mb-2 text-xl font-semibold text-slate-900">
                      {f.title}
                    </h3>
                    <p className="tabular-nums max-w-prose leading-relaxed text-slate-600">
                      {f.desc}
                    </p>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        </div>
      </section>

      {/* Qualifications */}
      <Reveal>
        <section className="bg-white py-20">
          <div className="mx-auto max-w-5xl px-6 text-center">
            <SectionEyebrow className="text-center">Eligibility</SectionEyebrow>
            <SectionHeading className="text-center">
              Admission Qualification
            </SectionHeading>
            <StaggerContainer className="mt-8 grid grid-cols-1 gap-6 md:grid-cols-3">
              {qualifications.map((q, i) => (
                <StaggerItem key={i}>
                  <div className="h-full rounded-2xl bg-white p-6 shadow-sm ring-1 ring-slate-200/40 transition-all hover:-translate-y-0.5 hover:shadow-lg">
                    <h3 className="mb-2 text-lg font-semibold text-primary">
                      {q.title}
                    </h3>
                    <p className="tabular-nums text-slate-600 leading-relaxed">
                      {q.desc}
                    </p>
                  </div>
                </StaggerItem>
              ))}
            </StaggerContainer>
          </div>
        </section>
      </Reveal>

      {/* CTA */}
      <Reveal>
        <section className="bg-section-navy py-20 px-6 text-center text-white">
          <div className="mx-auto max-w-3xl">
            <h2 className="font-display mb-4 text-3xl font-bold tracking-[-0.02em] text-white text-balance sm:text-4xl">
              Ready to Start Your ETEEAP Journey at LCCB?
            </h2>
            <p className="mx-auto mb-8 max-w-lg text-white/85 leading-relaxed">
              Apply today and take the next step in your career while earning your
              degree.
            </p>
            <div className="flex flex-wrap justify-center gap-4">
              <Link
                href="/courses"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-7 py-3 font-semibold text-primary shadow-sm transition-colors hover:bg-slate-100"
              >
                Apply Now
              </Link>
              <Link
                href="/overview"
                className="inline-flex min-h-12 items-center justify-center rounded-xl bg-blue-600 px-7 py-3 font-semibold text-white shadow-sm transition-colors hover:bg-blue-700"
              >
                Learn More
              </Link>
            </div>
          </div>
        </section>
      </Reveal>
    </>
  );
}
