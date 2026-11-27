"use client";

import Image from "next/image";
import Link from "next/link";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Reveal from "@/components/shared/Reveal";
import imgSrc from "@/config/img_src.json";

export default function About() {
  return (
    <div className="pt-14">
      {/* Hero Section */}
      <section className="relative flex h-64 w-full items-center justify-center overflow-hidden md:h-96">
        <Image
          src={imgSrc.heroImage}
          alt="ETEEAP Students"
          fill
          priority
          className="object-cover"
          sizes="100vw"
        />
        <div className="absolute inset-0 bg-black/45" />
        <h1 className="relative z-10 px-6 text-center font-display text-4xl font-bold tracking-[-0.025em] text-white md:text-5xl">
          About ETEEAP
        </h1>
      </section>

      <div className="mx-auto max-w-6xl space-y-20 px-6 py-20">
        {/* Overview */}
        <Reveal>
          <section className="rounded-xl border-l-4 border-blue-600 bg-white p-6 shadow-sm ring-1 ring-slate-200/30 md:p-12">
            <SectionEyebrow>Overview</SectionEyebrow>
            <SectionHeading>What is ETEEAP?</SectionHeading>
            <p className="tabular-nums max-w-prose leading-relaxed text-slate-700">
              The Expanded Tertiary Education Equivalency and Accreditation Program
              (ETEEAP) is an alternative education delivery mode, promulgated
              through Executive Order 330, which promotes access to continuing
              quality higher education. It is an effective system of academic
              equivalency and accreditation of prior learning from relevant work
              experiences and formal/non-formal educational training. Deputized
              Higher Educational Institutions (HEIs) are authorized to conduct
              competency-based evaluation and award appropriate degrees to
              deserving individuals.
            </p>
            <p className="tabular-nums mt-4 max-w-prose leading-relaxed text-slate-700">
              The Commission on Higher Education deputized LCC Bacolod to offer
              ETEEAP for Bachelor of Science in Business Administration, Liberal
              Arts in English Language Studies, and the Bachelor of Science in
              Hospitality Management. The program follows a revised curriculum
              based on a 10-month timeframe with classes every Saturday.
            </p>
          </section>
        </Reveal>

        {/* Mission & Vision */}
        <Reveal>
          <section className="bg-section-warm rounded-xl p-6 shadow-sm ring-1 ring-slate-200/30 md:p-12">
            <SectionEyebrow className="text-center">Mission &amp; Vision</SectionEyebrow>
            <SectionHeading className="text-center mb-10">
              Our Core Purpose
            </SectionHeading>
            <div className="grid gap-8 md:grid-cols-2">
              <div className="rounded-xl bg-white p-6 shadow-sm md:p-8">
                <h3 className="mb-3 text-lg font-semibold text-primary">Mission</h3>
                <p className="max-w-prose leading-relaxed text-slate-700">
                  Guided by the teachings of Christ and inspired by Augustinian
                  and Marian values, LCC Bacolod&rsquo;s ETEEAP is dedicated to
                  delivering quality, accessible, and transformative academic
                  programs that recognize prior learning and professional
                  experience. It upholds a culture of excellence in instruction,
                  innovation, and nation building to form lifelong learners and
                  professionals who embody integrity, leadership, and service
                  strengthening its role as the leading provider of future and
                  world ready graduates.
                </p>
              </div>
              <div className="rounded-xl bg-white p-6 shadow-sm md:p-8">
                <h3 className="mb-3 text-lg font-semibold text-primary">Vision</h3>
                <p className="max-w-prose leading-relaxed text-slate-700">
                  La Consolacion College Bacolod&rsquo;s ETEEAP envisions itself
                  as a Catholic academic community committed to excellence and
                  quality education for adult learners. It aspires to be the
                  leading provider of competent, compassionate, and
                  values-driven graduates in the Negros Island Region and beyond
                  who contribute to the creation of a just, humane, and
                  sustainable society.
                </p>
              </div>
            </div>
          </section>
        </Reveal>

        {/* Why Choose */}
        <Reveal>
          <section className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-slate-200/30 md:p-12">
            <SectionEyebrow>Benefits</SectionEyebrow>
            <SectionHeading>Why Choose ETEEAP?</SectionHeading>
            <ul className="mt-6 grid gap-6 md:grid-cols-2">
              <li className="flex items-start gap-3">
                <span className="shrink-0 text-2xl" aria-hidden="true">🎓</span>
                <span className="tabular-nums text-slate-700">
                  Opportunity for working adults to complete a degree within 10
                  months.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="shrink-0 text-2xl" aria-hidden="true">📅</span>
                <span className="text-slate-700">
                  Flexible class schedules (every Saturday).
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="shrink-0 text-2xl" aria-hidden="true">📋</span>
                <span className="text-slate-700">
                  Competency-based evaluation and recognition of prior learning.
                </span>
              </li>
              <li className="flex items-start gap-3">
                <span className="shrink-0 text-2xl" aria-hidden="true">⭐</span>
                <span className="text-slate-700">
                  Deputized HEIs ensure quality and official degree accreditation.
                </span>
              </li>
            </ul>
          </section>
        </Reveal>

        {/* CTA */}
        <Reveal>
          <section className="bg-section-navy rounded-xl p-12 text-center text-white">
            <SectionHeading className="text-center text-white">
              Ready to Begin?
            </SectionHeading>
            <p className="mx-auto mb-8 max-w-xl leading-relaxed text-white/85">
              Take the first step toward earning your degree.
            </p>
            <Link
              href="/courses"
              className="inline-flex min-h-12 items-center justify-center rounded-xl bg-white px-7 py-3 font-semibold text-primary shadow-md transition-colors hover:bg-slate-100"
            >
              Apply Now
            </Link>
          </section>
        </Reveal>
      </div>
    </div>
  );
}
