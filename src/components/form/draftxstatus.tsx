"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useRouter } from "next/navigation";
import { useAuth } from "@/context/AuthContext";
import { Fetch_to } from "@/utilities";
import { getObjectWithFallback, setObjectWithFallback, removeObject } from "@/utilities/idb";
import Reveal from "@/components/shared/Reveal";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Modal from "@/components/shared/Modal";

const ALUMNI_DRAFT_KEY = "eteeap-alumni-draft";
const APP_DRAFTS_KEY = "eteeap-application-drafts";

type DraftType = Record<string, unknown>;

function formatCreatedAt(value?: string) {
  if (!value) return "-";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return value;
  return d.toLocaleString();
}

function getDraftLabel(draft: DraftType): string {
  if (draft.programName) return String(draft.programName);
  if (draft.fullName || draft.applicantName) return `Alumni - ${draft.fullName || draft.applicantName}`;
  return "Unnamed Draft";
}

function getDraftName(draft: DraftType): string {
  return String(draft.applicantName || draft.fullName || draft.nickname || "-");
}

export default function Draft() {
  const reduced = useReducedMotion();
  const router = useRouter();
  const { email: userEmail } = useAuth();
  const [appDrafts, setAppDrafts] = useState<DraftType[]>([]);
  const [alumniDraft, setAlumniDraft] = useState<DraftType | null>(null);
  const [pendingDelete, setPendingDelete] = useState<
    | { type: "app"; index: number; label: string }
    | { type: "alumni"; label: string }
    | null
  >(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    void (async () => {
      try {
        const parsed = await getObjectWithFallback<DraftType[]>(APP_DRAFTS_KEY);
        if (Array.isArray(parsed)) {
          const normalizedUser = (userEmail || "").trim().toLowerCase();
          const scoped = normalizedUser
            ? parsed.filter((d) => {
                const draftEmail = String(d.email ?? "").trim().toLowerCase();
                return !draftEmail || draftEmail === normalizedUser;
              })
            : parsed;
          setAppDrafts(scoped);
        }
      } catch {
        // ignore drafts parse errors
      }
    })();
    const rawAlumni = window.localStorage.getItem(ALUMNI_DRAFT_KEY);
    if (rawAlumni) {
      try {
        const parsedAlumni = JSON.parse(rawAlumni) as DraftType;
        const normalizedUser = (userEmail || "").trim().toLowerCase();
        const alumniEmail = String(parsedAlumni?.email ?? "").trim().toLowerCase();
        if (!normalizedUser || !alumniEmail || alumniEmail === normalizedUser) {
          setAlumniDraft(parsedAlumni);
        } else {
          setAlumniDraft(null);
        }
      } catch {
        // ignore alumni draft parse errors
      }
    }
  }, [userEmail]);

  const handleContinueApp = async (draft: DraftType) => {
    if (typeof window === "undefined") return;
    try {
      await setObjectWithFallback("selected-application", draft);
    } catch {
      try {
        window.localStorage.setItem("selected-application", JSON.stringify(draft));
      } catch {
        try {
          window.sessionStorage.setItem("selected-application", JSON.stringify(draft));
        } catch {
          (window as unknown as { __SELECTED_APPLICATION__?: unknown }).__SELECTED_APPLICATION__ = draft;
        }
      }
    }
    router.push(`/form?program=${encodeURIComponent(String(draft.programName ?? ""))}`);
  };

  const handleContinueAlumni = () => {
    router.push("/alumni/alumniform");
  };

  const handleDeleteApp = (index: number) => {
    if (typeof window === "undefined") return;
    const deletedDraft = appDrafts[index];
    const updated = appDrafts.filter((_, i) => i !== index);
    setAppDrafts(updated);
    void (async () => {
      if (updated.length > 0) {
        await setObjectWithFallback(APP_DRAFTS_KEY, updated);
      } else {
        await removeObject(APP_DRAFTS_KEY);
        window.localStorage.removeItem(APP_DRAFTS_KEY);
        window.sessionStorage.removeItem(APP_DRAFTS_KEY);
      }
    })();
    if (userEmail && deletedDraft) {
      const program = String(deletedDraft.programName || "Unknown Program");
      Fetch_to("/services/supabase/activity_logs", {
        mode: "insert",
        user: userEmail,
        actions: "Draft Applicant",
        details: `Deleted draft application for: ${program}`,
      }).catch(() => {});
    }
  };

  const handleDeleteAlumni = () => {
    if (typeof window === "undefined") return;
    if (userEmail) {
      Fetch_to("/services/supabase/activity_logs", {
        mode: "insert",
        user: userEmail,
        actions: "Draft Applicant",
        details: "Deleted alumni draft application",
      }).catch(() => {});
    }
    window.localStorage.removeItem(ALUMNI_DRAFT_KEY);
    setAlumniDraft(null);
  };

  const confirmDelete = () => {
    if (!pendingDelete) return;
    if (pendingDelete.type === "app") {
      handleDeleteApp(pendingDelete.index);
    } else {
      handleDeleteAlumni();
    }
    setPendingDelete(null);
  };

  const hasAny = appDrafts.length > 0 || alumniDraft !== null;

  return (
    <div>
      {/* Hero */}
      <section className="relative w-full h-64 md:h-72 flex items-center justify-center overflow-hidden bg-primary">
        <div className="absolute inset-0 bg-black/40" />
        <div className="relative z-10 text-center px-6">
          <SectionEyebrow className="text-white/85">Saved Work</SectionEyebrow>
          <h1 className="text-4xl md:text-5xl font-bold text-white font-display tracking-[-0.025em]">
            My Drafts
          </h1>
          <p className="text-white/85 mt-4 max-w-prose mx-auto">
            Continue where you left off or review your saved applications.
          </p>
        </div>
      </section>

      <div className="max-w-5xl mx-auto px-6 py-20">
        {!hasAny ? (
          <Reveal>
            <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-12 text-center text-slate-600">
              <p className="text-lg font-semibold text-slate-900">No saved drafts yet.</p>
              <p className="text-sm mt-2 max-w-prose mx-auto">Start filling out an application form and save it as a draft to see it here.</p>
              <Link
                href="/courses"
                className="inline-flex min-h-11 items-center justify-center mt-6 rounded-xl bg-blue-600 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
              >
                Browse Programs
              </Link>
            </div>
          </Reveal>
        ) : (
          <Reveal>
            <div className="space-y-4">
              <AnimatePresence>
                {appDrafts.map((draft, i) => {
                  const label = getDraftLabel(draft);
                  return (
                    <motion.div
                      key={`app-${label}-${i}`}
                      layout={!reduced}
                      initial={reduced ? undefined : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={reduced ? undefined : { opacity: 0, scale: 0.98 }}
                      className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-5"
                      whileHover={reduced ? undefined : { y: -2, boxShadow: "0 8px 30px rgba(0,0,0,0.08)" }}
                    >
                      <div className="flex items-center justify-between flex-wrap gap-3">
                        <div>
                          <div className="text-md font-semibold text-slate-900">{label}</div>
                          <div className="mt-1 text-sm text-slate-600 tabular-nums">
                            {getDraftName(draft)} &bull; {formatCreatedAt(String(draft.created_at ?? draft.createdAt ?? ""))}
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button type="button" onClick={() => handleContinueApp(draft)} className="min-h-11 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors">Continue</button>
                          <button type="button" onClick={() => setPendingDelete({ type: "app", index: i, label })} className="min-h-11 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors">Delete</button>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
                {alumniDraft && (
                  <motion.div
                    key="alumni-draft-card"
                    layout={!reduced}
                    initial={reduced ? undefined : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={reduced ? undefined : { opacity: 0, scale: 0.98 }}
                    className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-5"
                    whileHover={reduced ? undefined : { y: -2, boxShadow: "0 8px 30px rgba(0,0,0,0.08)" }}
                  >
                    <div className="flex items-center justify-between flex-wrap gap-3">
                      <div>
                        <div className="text-md font-semibold text-slate-900">
                          {getDraftLabel(alumniDraft)}
                          <span className="ml-2 inline-flex items-center rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-medium text-blue-800">Alumni</span>
                        </div>
                        <div className="mt-1 text-sm text-slate-600 tabular-nums">
                          {getDraftName(alumniDraft)} &bull; {formatCreatedAt(String(alumniDraft.created_at ?? alumniDraft.createdAt ?? ""))}
                        </div>
                      </div>
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => handleContinueAlumni()} className="min-h-11 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors">Continue</button>
                        <button type="button" onClick={() => setPendingDelete({ type: "alumni", label: getDraftLabel(alumniDraft) })} className="min-h-11 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 transition-colors">Delete</button>
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </Reveal>
        )}
      </div>

      <Modal open={Boolean(pendingDelete)} onClose={() => setPendingDelete(null)} size="sm" labelledBy="delete-draft-title">
        <div className="p-6">
          <h3 id="delete-draft-title" className="text-lg font-semibold text-slate-900">Delete Draft?</h3>
          <p className="mt-3 text-sm text-slate-600 max-w-prose">
            Are you sure you want to delete <span className="font-semibold text-slate-900">{pendingDelete?.label}</span>? This cannot be undone.
          </p>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
              className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={confirmDelete}
              className="min-h-11 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
            >
              Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
