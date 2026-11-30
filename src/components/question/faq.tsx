"use client";

import { useState } from "react";
import { FiSearch, FiChevronDown } from "react-icons/fi";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Reveal from "@/components/shared/Reveal";

const faqs = [
  {
    question: "What is ETEEAP?",
    answer:
      "ETEEAP (Expanded Tertiary Education Equivalency and Accreditation Program) allows working professionals to earn a college degree based on their work experience, skills, and competencies.",
  },
  {
    question: "Who is eligible for ETEEAP?",
    answer:
      "Applicants must be at least high school graduates with a minimum of 5 years relevant work experience in their chosen field.",
  },
  {
    question: "Can I apply online for ETEEAP?",
    answer:
      "Yes. The entire application process is done online including form submission, uploading requirements, and tracking application status.",
  },
  {
    question: "What are the common requirements for ETEEAP?",
    answer:
      "PSA Birth Certificate, Resume/CV, Certificate of Employment, NBI Clearance, Transcript or Diploma, training certificates, and recommendation letter.",
  },
  {
    question: "Can I save my application as draft?",
    answer:
      "Yes. You can save your application as draft and continue editing it anytime before final submission.",
  },
  {
    question: "Can I edit my application after submitting?",
    answer:
      "No. Once submitted, applications cannot be edited unless returned for revision by the admin.",
  },
  {
    question: "How long does application review take?",
    answer:
      "The evaluation usually takes 3–5 business days depending on document completeness and verification.",
  },
  {
    question: "How do I become part of the alumni list?",
    answer:
      "You must create an account, go to the Alumni page, and fill out the alumni registration form.",
  },
  {
    question: "What happens after submitting the alumni form?",
    answer:
      "After submission, you will choose whether to publish your information publicly or keep it private. Your application will then be sent for admin verification.",
  },
  {
    question: "What is the difference between Public and Private alumni profile?",
    answer:
      "Public means your profile will be visible on the alumni page. Private means your data is stored but not shown publicly.",
  },
  {
    question: "Do I need admin approval for alumni registration?",
    answer:
      "Yes. All alumni submissions must be reviewed and approved by the administrator before becoming official.",
  },
  {
    question: "Can I change my public/private setting later?",
    answer:
      "Yes, but changes must still be reviewed and approved by the administrator.",
  },
  {
    question: "Can I be automatically added after graduation?",
    answer:
      "No. Alumni registration is manual. Users must actively submit their alumni form.",
  },
  {
    question: "What happens if my alumni application is rejected?",
    answer:
      "You will receive feedback from the admin and may update and resubmit your application.",
  },
  {
    question: "Why can't I submit my application?",
    answer:
      "Most likely required fields or documents are missing. Make sure all required inputs and files are uploaded before submitting.",
  },
  {
    question: "Why is my file upload not working?",
    answer:
      "Ensure your file is in the correct format (PDF, JPG, PNG) and is not corrupted or too large.",
  },
  {
    question: "How do I track my application status?",
    answer:
      "You can check your dashboard or applications page to see if your status is pending, approved, or rejected.",
  },
  {
    question: "What should I do if the system is not working?",
    answer:
      "Try refreshing the page, clearing your browser cache, or using a different browser.",
  },
  {
    question: "Who do I contact for help?",
    answer:
      "You can contact the ETEEAP coordinator or system administrator for assistance.",
  },
];

export default function FAQ() {
  const reduced = useReducedMotion();
  const [searchQuery, setSearchQuery] = useState("");
  const [openIndices, setOpenIndices] = useState<Set<number>>(() => new Set([0]));

  const filteredFAQs = faqs.filter((faq) =>
    faq.question.toLowerCase().includes(searchQuery.toLowerCase()) ||
    faq.answer.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const allExpanded =
    filteredFAQs.length > 0 &&
    filteredFAQs.every((_, idx) => openIndices.has(idx));

  const toggleFAQ = (index: number) => {
    setOpenIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const toggleAll = () => {
    if (allExpanded) {
      setOpenIndices(new Set());
    } else {
      setOpenIndices(new Set(filteredFAQs.map((_, idx) => idx)));
    }
  };

  return (
    <div className="pt-14">
      {/* Hero */}
      <section className="relative flex h-64 w-full items-center justify-center overflow-hidden bg-primary md:h-72">
        <div className="absolute inset-0 bg-black/40" />
        <div className="relative z-10 px-6 text-center">
          <SectionEyebrow className="text-center text-blue-200">
            Help Center
          </SectionEyebrow>
          <h1 className="font-display text-4xl font-bold tracking-[-0.025em] text-white md:text-5xl">
            ETEEAP &amp; Alumni System FAQ
          </h1>
          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-white/80">
            Find answers to the most common questions about applications and the
            alumni system.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-4xl space-y-8 px-4 py-20 md:px-8">
        {/* Search */}
        <Reveal>
          <search>
            <label htmlFor="faq-search" className="sr-only">
              Search frequently asked questions
            </label>
            <div className="flex items-center rounded-full bg-white px-5 py-2.5 shadow-sm ring-1 ring-slate-200/70 focus-within:ring-2 focus-within:ring-blue-500/35 focus-within:ring-offset-1">
              <FiSearch className="mr-3 shrink-0 text-lg text-slate-500" aria-hidden="true" />
              <input
                id="faq-search"
                type="search"
                placeholder="Search a question..."
                className="w-full min-w-0 bg-transparent text-sm text-slate-800 placeholder:text-slate-400 outline-none"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </search>
        </Reveal>

        {filteredFAQs.length > 0 ? (
          <div className="flex items-center justify-between gap-4">
            <p className="tabular-nums text-sm text-slate-600">
              {filteredFAQs.length} question{filteredFAQs.length === 1 ? "" : "s"}
            </p>
            <button
              type="button"
              onClick={toggleAll}
              aria-expanded={allExpanded}
              className="rounded-lg px-3 py-1.5 text-sm font-semibold text-blue-600 hover:bg-blue-50 transition-colors"
            >
              {allExpanded ? "Collapse all" : "Expand all"}
            </button>
          </div>
        ) : null}

        {/* Semantic Accessible Accordion */}
        <Reveal>
          <section aria-label="Questions and answers" className="space-y-3">
            {filteredFAQs.length > 0 ? (
              filteredFAQs.map((faq, index) => {
                const isOpen = openIndices.has(index);
                const panelId = `faq-panel-${index}`;
                return (
                  <div
                    key={faq.question}
                    className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/50 transition-shadow hover:shadow-md"
                  >
                    <h2>
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleFAQ(index)}
                        className="flex min-h-14 w-full items-center justify-between gap-4 px-5 py-4 text-left text-base font-semibold text-slate-900 hover:bg-slate-50/70 transition-colors cursor-pointer sm:text-lg"
                      >
                        <span>{faq.question}</span>
                        <FiChevronDown
                          className={`shrink-0 text-xl text-blue-600 transition-transform duration-200 ${
                            isOpen ? "rotate-180" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    </h2>
                    <AnimatePresence initial={false}>
                      {isOpen ? (
                        <motion.div
                          id={panelId}
                          initial={
                            reduced ? { opacity: 0 } : { height: 0, opacity: 0 }
                          }
                          animate={
                            reduced
                              ? { opacity: 1 }
                              : { height: "auto", opacity: 1 }
                          }
                          exit={
                            reduced ? { opacity: 0 } : { height: 0, opacity: 0 }
                          }
                          transition={{
                            type: "spring",
                            stiffness: 380,
                            damping: 32,
                          }}
                          className="overflow-hidden"
                        >
                          <div className="border-t border-slate-100 px-5 pb-5 pt-3">
                            <p className="max-w-prose text-sm leading-relaxed text-slate-600 sm:text-base">
                              {faq.answer}
                            </p>
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                );
              })
            ) : (
              <p className="mt-10 text-center text-slate-500">
                No results found.
              </p>
            )}
          </section>
        </Reveal>
      </div>
    </div>
  );
}
