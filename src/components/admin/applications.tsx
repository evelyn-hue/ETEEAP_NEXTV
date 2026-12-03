"use client";
import { useEffect, useState, useMemo } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Fetch_to } from "@/utilities";
import {
  FileText,
  Eye,
  X,
  RefreshCw,
  Search,
  AlertCircle,
} from "lucide-react";
import Reveal from "@/components/shared/Reveal";
import Skeleton from "@/components/shared/Skeleton";
import Modal from "@/components/shared/Modal";
import { ALL_DOCUMENTS } from "@/lib/documents";

type ApplicationStatus =
  | "draft"
  | "Under Review"
  | "accepted"
  | "rejected"
  | "Approve"
  | "Reject"
  | "Delete"
  | "Pending"
  | "pending";

interface Application {
  id: string;
  email: string;
  applicantName: string;
  civil_status?: string;
  businessName?: string;
  isBusinessOwner?: string;
  program: string;
  form_status: ApplicationStatus;
  created_at: string;
  letterOfIntent?: string;
  resume?: string;
  picture?: string;
  [key: string]: string | undefined;
}

function StatusBadge({ status }: { status: ApplicationStatus }) {
  const normalized = String(status).toLowerCase();
  const styles =
    normalized.includes("accept") || normalized === "accepted"
      ? "bg-green-100 text-green-800"
      : normalized.includes("reject")
      ? "bg-red-100 text-red-800"
      : normalized.includes("under review") || normalized.includes("pending")
      ? "bg-blue-100 text-blue-800"
      : normalized.includes("delete")
      ? "bg-slate-100 text-slate-700"
      : "bg-amber-100 text-amber-800";

  return (
    <span className={`rounded-full px-3 py-1 text-xs font-semibold ${styles}`}>
      {status}
    </span>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-sm font-medium text-slate-900">{value || "N/A"}</p>
    </div>
  );
}

export default function AdminApplications() {
  const reduced = useReducedMotion();
  const [applications, setApplications] = useState<Application[]>([]);
  const [fetching, setFetching] = useState(true);
  const [query, setQuery] = useState("");
  const [selectedApp, setSelectedApp] = useState<Application | null>(null);

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    setFetching(true);
    try {
      const result = await Fetch_to("/services/supabase/form/retrieve-all", {});

      if (result.success && Array.isArray(result.data)) {
        setApplications(result.data as Application[]);
      } else {
        console.error("Failed to fetch applications:", result.message);
      }
    } catch (error) {
      console.error("Error fetching applications:", error);
    } finally {
      setFetching(false);
    }
  };
  const normalizeStatus = (status: string) => {
    const normalized = String(status).trim().toLowerCase();
    if (normalized.includes("under review") || normalized.includes("pending") || normalized.includes("pending review")) return "under review";
    if (normalized.includes("reject")) return "rejected";
    if (normalized.includes("delete")) return "delete";
    if (normalized.includes("accept") || normalized.includes("approve") || normalized.includes("approved")) return "accepted";
    if (normalized.includes("draft")) return "draft";
    return normalized;
  };

  const totals = useMemo(() => {
    return applications.reduce(
      (acc, item) => {
        const status = normalizeStatus(String(item.form_status));
        if (status === "draft") acc.draft += 1;
        if (status === "under review") acc.underReview += 1;
        if (status === "accepted") acc.accepted += 1;
        if (status === "rejected") acc.rejected += 1;
        return acc;
      },
      { draft: 0, underReview: 0, accepted: 0, rejected: 0 }
    );
  }, [applications]);

  const filteredApplications = applications.filter((item) => {
    const haystack = `${item.applicantName} ${item.email} ${item.program} ${item.form_status}`.toLowerCase();
    return haystack.includes(query.toLowerCase());
  });

  const sortedApplications = useMemo(() => {
    // reuse outer normalizeStatus

    const statusOrder: Record<string, number> = {
      "under review": 0,
      rejected: 1,
      delete: 2,
      accepted: 3,
      draft: 4,
    };

    return [...filteredApplications].sort((a, b) => {
      const aStatus = statusOrder[normalizeStatus(a.form_status)] ?? 99;
      const bStatus = statusOrder[normalizeStatus(b.form_status)] ?? 99;
      if (aStatus !== bStatus) return aStatus - bStatus;
      return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
    });
  }, [filteredApplications]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString();
  };

  return (
    <main className="min-h-screen bg-section-warm p-4 pt-16 sm:p-6 sm:pt-16 md:pt-6">
      <div className="mx-auto max-w-7xl">
        {/* Page Header */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Applications</p>
          <h1 className="mt-1.5 text-2xl font-bold text-slate-900 font-display tracking-[-0.02em]">Verify Applications</h1>
          <p className="mt-1 text-sm text-slate-600">Review and manage all submitted applications from applicants.</p>
        </div>

        {/* Stats + Actions */}
        <Reveal>
        <div className="mb-6 rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30 sm:p-5">

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl bg-amber-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-amber-800 tabular-nums">{totals.draft}</p>
                <p className="text-xs uppercase tracking-wide text-amber-700 font-semibold">Draft</p>
              </div>
              <div className="rounded-xl bg-blue-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-blue-800 tabular-nums">{totals.underReview}</p>
                <p className="text-xs uppercase tracking-wide text-blue-700 font-semibold">Under Review</p>
              </div>
              <div className="rounded-xl bg-green-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-green-800 tabular-nums">{totals.accepted}</p>
                <p className="text-xs uppercase tracking-wide text-green-700 font-semibold">Accepted</p>
              </div>
              <div className="rounded-xl bg-red-50 px-4 py-3 text-center">
                <p className="text-2xl font-bold text-red-800 tabular-nums">{totals.rejected}</p>
                <p className="text-xs uppercase tracking-wide text-red-700 font-semibold">Rejected</p>
              </div>
            </div>
          </div>
        </Reveal>

        {/* Search + Refresh */}
        <search aria-label="Search applications" className="mb-6 flex items-center gap-3">
          <div className="flex-1 flex items-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 min-h-11 shadow-sm ring-1 ring-transparent focus-within:ring-2 focus-within:ring-blue-500/30 focus-within:border-blue-500 transition-all">
            <Search className="shrink-0 text-slate-500" size={18} aria-hidden="true" />
            <label htmlFor="admin-apps-search" className="sr-only">Search applications</label>
            <input
              id="admin-apps-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search by name, email, program, or status..."
              className="w-full min-w-0 bg-transparent text-sm text-slate-900 outline-none placeholder:text-slate-500"
            />
          </div>
          <button
            type="button"
            onClick={fetchApplications}
            disabled={fetching}
            className="shrink-0 inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60 shadow-sm"
          >
            <RefreshCw className={fetching ? "animate-spin" : ""} size={16} aria-hidden="true" />
            Refresh
          </button>
        </search>

        {/* Loading State */}
        {fetching ? (
          <>
            {/* Mobile skeleton */}
            <section className="space-y-4 md:hidden">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30">
                  <Skeleton className="h-5 w-3/4 mb-3" />
                  <Skeleton className="h-4 w-1/2 mb-2" />
                  <Skeleton className="h-4 w-2/3" />
                </div>
              ))}
            </section>
            {/* Desktop skeleton */}
            <section className="hidden md:block overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/30">
              <div className="border-b border-slate-200 px-6 py-4">
                <Skeleton className="h-6 w-48" />
              </div>
              <div className="p-6 space-y-4">
                {Array.from({ length: 5 }).map((_, i) => (
                  <div key={i} className="flex gap-6">
                    <Skeleton className="h-5 w-40" />
                    <Skeleton className="h-5 w-56" />
                    <Skeleton className="h-5 w-32" />
                    <Skeleton className="h-5 w-24" />
                    <Skeleton className="h-5 w-36" />
                    <Skeleton className="h-5 w-20 ml-auto" />
                  </div>
                ))}
              </div>
            </section>
          </>
        ) : (
          <>
            {/* Mobile View */}
            <Reveal>
            <section className="space-y-4 md:hidden">
              {sortedApplications.map((item) => (
                <article
                  key={item.id}
                  className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-slate-200/30"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-semibold text-slate-900">{item.applicantName}</h3>
                      <p className="text-xs text-slate-500">{item.email}</p>
                    </div>
                    <StatusBadge status={item.form_status} />
                  </div>

                  <div className="mt-4 grid gap-2 text-sm text-slate-700">
                    <p>
                      <span className="font-medium text-slate-900">Program:</span> {item.program}
                    </p>
                    <p>
                      <span className="font-medium text-slate-900">Submitted:</span>{" "}
                      <span className="tabular-nums">{formatDate(item.created_at)}</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedApp(item)}
                    className="mt-4 w-full min-h-11 inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-blue-700"
                  >
                    <Eye size={16} aria-hidden="true" />
                    View Details
                  </button>
                </article>
              ))}
            </section>
            </Reveal>

            {/* Desktop Table View */}
            <Reveal>
            <section className="hidden overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200/30 md:block">
              <div className="border-b border-slate-200 px-6 py-4">
                <h2 className="text-lg font-semibold text-slate-900 tabular-nums">
                  Applications ({filteredApplications.length})
                </h2>
              </div>

              <div
                className="table-scroll-region max-h-[38rem] overflow-y-auto"
                tabIndex={0}
                role="region"
                aria-label="Verify applications table"
              >
                <table className="w-full min-w-175">
                  <caption className="sr-only">Submitted applicant applications</caption>
                  <thead className="sticky top-0 z-10 bg-blue-800 text-left text-sm text-white">
                    <tr>
                      <th scope="col" className="px-6 py-4 font-semibold">Applicant</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Email</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Program</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Status</th>
                      <th scope="col" className="px-6 py-4 font-semibold">Submitted</th>
                      <th scope="col" className="px-6 py-4 font-semibold text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 bg-white">
                    {sortedApplications.map((item) => (
                      <motion.tr key={item.id} className="transition-colors hover:bg-blue-50/40">
                        <td className="px-6 py-4 text-sm font-medium text-slate-900">
                          {item.applicantName}
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600">{item.email}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{item.program}</td>
                        <td className="px-6 py-4">
                          <StatusBadge status={item.form_status} />
                        </td>
                        <td className="px-6 py-4 text-sm text-slate-600 tabular-nums whitespace-nowrap">
                          {formatDate(item.created_at)}
                        </td>
                        <td className="px-6 py-4 text-right">
                          <button
                            type="button"
                            onClick={() => setSelectedApp(item)}
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-blue-700 transition shadow-xs"
                          >
                            <Eye size={15} aria-hidden="true" />
                            View
                          </button>
                        </td>
                      </motion.tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
            </Reveal>
          </>
        )}

        {/* Modal - Application Details */}
        <Modal
          open={Boolean(selectedApp)}
          onClose={() => setSelectedApp(null)}
          variant="sheet"
          size="xl"
          labelledBy="apps-detail-title"
          className="h-dvh sm:h-[92dvh] flex flex-col overflow-hidden"
        >
          {selectedApp && (
            <div className="flex flex-col h-full min-h-0 overflow-hidden bg-white">
              {/* Modal Header */}
              <div className="flex items-start justify-between border-b border-slate-200 px-6 py-4 bg-white shrink-0">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">
                    Application Details
                  </p>
                  <h2 id="apps-detail-title" className="mt-1 text-2xl font-bold text-slate-900">
                    {selectedApp.applicantName}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">{selectedApp.email}</p>
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  aria-label="Close application details"
                  className="icon-hit-target rounded-full p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                >
                  <X size={24} aria-hidden="true" />
                </button>
              </div>

              {/* Modal Content */}
              <div className="p-6 space-y-6 flex-1 min-h-0 overflow-y-auto overscroll-contain">
                {/* Application Information */}
                <section className="rounded-2xl bg-slate-50 p-5 border border-slate-200">
                  <h3 className="font-semibold text-slate-900 mb-4">Application Information</h3>
                  <div className="grid gap-4 md:grid-cols-2">
                    <Detail label="Applicant Name" value={selectedApp.applicantName} />
                    <Detail label="Email" value={selectedApp.email} />
                    <Detail label="Civil Status" value={selectedApp.civil_status} />
                    <Detail label="Program" value={selectedApp.program} />
                    <Detail label="Status" value={selectedApp.form_status} />
                    <Detail label="Business Owner" value={selectedApp.isBusinessOwner} />
                    <Detail label="Business Name" value={selectedApp.businessName} />
                    <Detail
                      label="Submitted Date"
                      value={formatDate(selectedApp.created_at)}
                    />
                  </div>
                </section>

                {/* Documents Preview */}
                <section className="rounded-2xl bg-slate-50 p-5 border border-slate-200">
                  <h3 className="font-semibold text-slate-900 mb-4">Uploaded Documents</h3>
                  <div className="space-y-2">
                    {ALL_DOCUMENTS.map((doc) => {
                      const val = selectedApp[doc.key];
                      if (!val || typeof val !== "string" || val.trim() === "") return null;
                      return (
                        <a
                          key={doc.key}
                          href={val}
                          target="_blank"
                          rel="noreferrer"
                          className="flex min-h-11 items-center gap-2 p-3 bg-blue-50 rounded-xl hover:bg-blue-100 transition"
                        >
                          <FileText className="w-4 h-4 text-blue-700 shrink-0" aria-hidden="true" />
                          <span className="text-sm font-medium text-blue-700 truncate">
                            {doc.label}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </section>

                {/* Warning for Under Review */}
                {selectedApp.form_status === "Under Review" && (
                  <div className="rounded-2xl bg-amber-50 border border-amber-200 p-5 flex gap-3">
                    <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" aria-hidden="true" />
                    <div>
                      <p className="font-semibold text-amber-900 mb-1">
                        Application Under Review
                      </p>
                      <p className="text-sm text-amber-800 max-w-prose">
                        This application is currently being reviewed by the verification team.
                      </p>
                    </div>
                  </div>
                )}
              </div>

              {/* Modal Footer */}
              <div className="border-t border-slate-200 px-6 py-4 safe-bottom flex justify-end gap-3 shrink-0 bg-white">
                <button
                  type="button"
                  onClick={() => setSelectedApp(null)}
                  className="min-h-11 px-4 py-2 rounded-xl border border-slate-300 text-slate-700 font-medium hover:bg-slate-50 transition"
                >
                  Close
                </button>
                <a
                  href={`/form/civilstatus/${selectedApp.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="min-h-11 px-4 py-2 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition flex items-center gap-2"
                >
                  <Eye size={16} aria-hidden="true" />
                  Full Review
                </a>
              </div>
            </div>
          )}
        </Modal>
      </div>
    </main>
  );
}
