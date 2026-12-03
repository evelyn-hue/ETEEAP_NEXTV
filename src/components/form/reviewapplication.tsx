"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Fetch_to from "@/utilities/Fetch_to";
import Fetch_toFile from "@/utilities/Fetch_toFile";
import { getObjectWithFallback, setObjectWithFallback, removeObject } from "@/utilities/idb";
import api_link from "@/config/api_link.json";
import { CheckCircle, FileText, AlertCircle, Loader2, X, Eye, Download } from "lucide-react";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Reveal from "@/components/shared/Reveal";
import Modal from "@/components/shared/Modal";
import {
  ALL_DOCUMENTS,
  DOCUMENT_KEY_TO_LABEL,
  getRequiredDocumentKeys,
} from "@/lib/documents";

const DRAFTS_KEY = "eteeap-application-drafts";

type StoredFile = {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
};

type DraftApplication = {
  applicantName: string;
  email?: string;
  isBusinessOwner: string;
  businessName: string;
  files: Record<string, StoredFile[]>;
  form_status?: string;
  programName?: string;
};

type SelectedApplication = {
  id?: number;
  created_at?: string;
  isBusinessOwner?: string;
  letterOfIntent?: string | null;
  resume?: string | null;
  picture?: string | null;
  applicationForm?: string | null;
  recommendationLetter?: string | null;
  schoolCredentials?: string | null;
  highSchoolDiploma?: string | null;
  transcript?: string | null;
  birthCertificate?: string | null;
  marriageCertificate?: string | null;
  employmentCertificate?: string | null;
  nbiClearance?: string | null;
  businessRegistration?: string | null;
  certificates?: string | null;
  email?: string;
  applicantName?: string;
  businessName?: string | null;
  program?: string | null;
  form_status?: string;
};

type JWTProps = {
  fullname: string;
  email: string;
  phone: string;
  status: string;
  isBusinessOwner?: string;
};

function shortenLinkLabel(value: string) {
  if (!value) return "-";
  if (value.length <= 20) return value;
  return `${value.slice(0, 50)}..`;
}

function formatFileSize(bytes: number) {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function isImageAttachment(nameOrUrl: string, mime?: string) {
  if (mime?.startsWith("image/")) return true;
  return /\.(jpe?g|png|gif|webp)(\?|$)/i.test(nameOrUrl) || nameOrUrl.startsWith("data:image/");
}

function isPdfAttachment(nameOrUrl: string, mime?: string) {
  if (mime === "application/pdf") return true;
  return /\.pdf(\?|$)/i.test(nameOrUrl) || nameOrUrl.startsWith("data:application/pdf");
}

async function getDraft() {
  if (typeof window === "undefined") return null;

  try {
    const drafts = await getObjectWithFallback<DraftApplication[]>(DRAFTS_KEY);
    return drafts && drafts.length > 0 ? drafts[drafts.length - 1] : null;
  } catch {
    return null;
  }
}

function dataUrlToFile(dataUrl: string, name: string, type: string) {
  const [header, base64] = dataUrl.split(",");
  const mime = type || header.match(/data:(.*?);base64/)?.[1] || "application/octet-stream";
  const binary = atob(base64 ?? "");
  const bytes = new Uint8Array(binary.length);

  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }

  return new File([bytes], name, { type: mime });
}

export default function ReviewApplication({ fullname, email, phone, status, isBusinessOwner }: JWTProps) {
  const router = useRouter();
  const [draft, setDraft] = useState<DraftApplication | null>(null);
  const [selectedApplication, setSelectedApplication] = useState<SelectedApplication | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressLabel, setProgressLabel] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [submitSuccess, setSubmitSuccess] = useState("");
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [showSubmitConfirm, setShowSubmitConfirm] = useState(false);
  const [previewFile, setPreviewFile] = useState<{
    name: string;
    url: string;
    isImage: boolean;
    isPdf: boolean;
  } | null>(null);

  const handleDeleteFile = async (fileKey: string, fileIndex: number) => {
    const currentDraft = draft ?? (await getDraft());
    if (!currentDraft) return;

    const prevDraft = currentDraft;
    const updatedFiles = { ...currentDraft.files };
    if (updatedFiles[fileKey]) {
      updatedFiles[fileKey] = updatedFiles[fileKey].filter((_, index) => index !== fileIndex);
      if (updatedFiles[fileKey].length === 0) {
        delete updatedFiles[fileKey];
      }
    }

    const updatedDraft: DraftApplication = {
      ...currentDraft,
      files: updatedFiles,
    };

    // Optimistic update for responsive deletion
    setDraft(updatedDraft);
    try {
      const allDrafts = (await getObjectWithFallback<DraftApplication[]>(DRAFTS_KEY).catch(() => null)) ?? [];
      const idx = allDrafts.findIndex((d) => d.programName === updatedDraft.programName);
      if (idx >= 0) {
        allDrafts[idx] = updatedDraft;
      } else {
        allDrafts.push(updatedDraft);
      }
      await setObjectWithFallback(DRAFTS_KEY, allDrafts);
    } catch {
      setDraft(prevDraft);
      setSubmitError("Unable to remove file right now. Please try again.");
    }
  };
  
  const currentStatus = (selectedApplication?.form_status || draft?.form_status || "").toLowerCase().trim();
  const isUnderReview = currentStatus === "under review";
  const isDraft = currentStatus === "draft";
  const isReject = currentStatus === "reject";
  const isMarried = status?.toLowerCase() === "married";

  // Required documents based on unified rules
  const getRequiredDocuments = () => {
    const effectiveBusinessOwner =
      selectedApplication?.isBusinessOwner || draft?.isBusinessOwner || isBusinessOwner;
    return getRequiredDocumentKeys({
      isMarried,
      isBusinessOwner: effectiveBusinessOwner === "Yes",
    });
  };

  const validateRequiredDocuments = async (): Promise<boolean> => {
    const currentDraft = draft ?? (await getDraft());
    if (!currentDraft) return false;

    const required = getRequiredDocuments();
    const missingDocs: string[] = [];

    for (const docKey of required) {
      const files = currentDraft.files?.[docKey] ?? [];
      const submittedValue = selectedApplication?.[docKey as keyof SelectedApplication];
      if (files.length === 0 && !submittedValue) {
        missingDocs.push(DOCUMENT_KEY_TO_LABEL[docKey] || docKey);
      }
    }

    setValidationErrors(missingDocs);
    return missingDocs.length === 0;
  };

  useEffect(() => {
    if (typeof window === "undefined") return;
    void (async () => {
      const draftFromStore = await getDraft();
      setDraft(draftFromStore);

      const storedSelected = await getObjectWithFallback<SelectedApplication>("selected-application");
      if (storedSelected) {
        setSelectedApplication(storedSelected);
        return;
      }

      let raw = window.localStorage.getItem("selected-application");
      if (!raw) {
        raw = window.sessionStorage.getItem("selected-application");
      }
      if (!raw) {
        const fallback = (window as unknown as { __SELECTED_APPLICATION__?: unknown }).__SELECTED_APPLICATION__;
        if (fallback) {
          setSelectedApplication(fallback as SelectedApplication);
          return;
        }
      }

      if (!raw) return;

      try {
        setSelectedApplication(JSON.parse(raw) as SelectedApplication);
      } catch {
        setSelectedApplication(null);
      }
    })();
  }, []);

  const notifyApplicant = async (userEmail: string, action: string, details: string) => {
    if (!userEmail) return;
    await Fetch_to(api_link.activity_logs, {
      mode: "insert",
      user: userEmail,
      actions: action,
      details,
    });
  };

  const handleSubmit = async (nextStatus: string) => {
    if (isDraft || isReject) return router.push("/courses");
    
    // Validate required documents before submitting
    if (!(await validateRequiredDocuments())) {
      setSubmitError("Please upload all required documents before submitting.");
      return;
    }

    const currentDraft = draft ?? (await getDraft());
    if (!currentDraft) {
      setSubmitError("No Data found in local storage.");
      return;
    }

    const submitEmail = currentDraft.email || email;
    if (!submitEmail) {
      setSubmitError("Email is required before submission.");
      return;
    }

    setSubmitting(true);
    setProgress(0);
    setProgressLabel("Preparing files...");
    setSubmitError("");
    setSubmitSuccess("");
    setValidationErrors([]);

    try {
      const uploads: Array<{ file: File; documentType: string }> = [];
      for (const [documentType, files] of Object.entries(currentDraft.files)) {
        for (const file of files) {
          uploads.push({
            file: dataUrlToFile(file.dataUrl, file.name, file.type),
            documentType,
          });
        }
      }

      setProgressLabel(`Submitting ${uploads.length} file${uploads.length === 1 ? "" : "s"}...`);

      const response = await Fetch_toFile(
        api_link.form.submit,
        {
          files: uploads.map(({ file }) => file),
          documentTypes: uploads.map(({ documentType }) => documentType),
          fields: {
            email: submitEmail,
            applicantName: currentDraft.applicantName || fullname || "",
            businessName: currentDraft.businessName || "",
            isBusinessOwner: currentDraft.isBusinessOwner || "No",
            programName: currentDraft.programName || "",
            form_status: nextStatus,
          },
        },
        {
          onProgress: (value, message) => {
            setProgress(value);
            setProgressLabel(message);
          },
        },
      );

      if (!response.success) {
        throw new Error(response.message || "Submission failed.");
      }

      setProgress(100);
      setProgressLabel("Finalizing...");
      window.localStorage.removeItem("selected-application");
      window.sessionStorage.removeItem("selected-application");
      await removeObject("selected-application").catch(() => null);
      delete (window as unknown as Record<string, unknown>)["__idb_selected-application__"];
      const submittedProgram = currentDraft.programName;
      if (submittedProgram) {
        const drafts = (await getObjectWithFallback<DraftApplication[]>(DRAFTS_KEY).catch(() => null)) ?? [];
        const filtered = drafts.filter((d) => d.programName !== submittedProgram);
        window.localStorage.removeItem(DRAFTS_KEY);
        window.sessionStorage.removeItem(DRAFTS_KEY);
        delete (window as unknown as Record<string, unknown>)[`__idb_${DRAFTS_KEY}__`];
        if (filtered.length > 0) {
          await setObjectWithFallback(DRAFTS_KEY, filtered);
        } else {
          await removeObject(DRAFTS_KEY).catch(() => null);
        }
      }
      setSubmitSuccess(response.message || "Your application was submitted successfully.");
      await notifyApplicant(
        submitEmail,
        "Under Review Applicant",
        "Your application has been submitted and is now under review.",
      );

      setTimeout(() => {
        router.push("/form/applicationstatus");
      }, 1800);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Submission failed.";
      setSubmitError(message);
    } finally {
      setSubmitting(false);
    }
  };

  const applicantName = selectedApplication?.applicantName || fullname || draft?.applicantName || "-";
  const applicantEmail = selectedApplication?.email || email || draft?.email || "-";
  const programName = selectedApplication?.program || draft?.programName || "ETEEAP Program";

  return (
    <div className="min-h-screen sm:mt-16">
      <div className="max-w-5xl mx-auto px-4 md:px-6 py-10 md:py-16">
        {/* Application Summary Section */}
        <Reveal>
        <div className="mb-8">
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/30 p-6 md:p-8">
            <div className="grid md:grid-cols-2 gap-4 md:gap-6 items-center">
              <div>
                <SectionEyebrow>Summary</SectionEyebrow>
                <SectionHeading>Application Review</SectionHeading>
                <p className="text-slate-600 text-lg">{programName}</p>
              </div>
              <div className="flex items-center justify-start md:justify-end">
                <div className="flex items-center gap-3 bg-green-50 px-6 py-3 rounded-full border border-green-200">
                  <CheckCircle className="w-6 h-6 text-green-600" aria-hidden="true" />
                  <span className="text-green-800 font-semibold">Ready for Submission</span>
                </div>
              </div>
            </div>
          </div>
        </div>
        </Reveal>

        {/* Personal Information Section */}
        <Reveal>
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-blue-900 mb-4">Personal Information</h2>
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/30 p-6 md:p-8">
            <div className="grid md:grid-cols-2 gap-6">
              <div className="border-b md:border-b-0 pb-6 md:pb-0">
                <p className="text-slate-600 text-sm font-medium mb-2">Full Name</p>
                <p className="text-slate-900 font-semibold">{applicantName}</p>
              </div>
              <div className="border-b md:border-b-0 pb-6 md:pb-0">
                <p className="text-slate-600 text-sm font-medium mb-2">Email Address</p>
                <p className="text-slate-900 font-semibold break-all">{applicantEmail}</p>
              </div>
              <div className="border-b md:border-b-0 pb-6 md:pb-0">
                <p className="text-slate-600 text-sm font-medium mb-2">Phone Number</p>
                <p className="text-slate-900 font-semibold tabular-nums">{phone || "-"}</p>
              </div>
              <div className="border-b md:border-b-0 pb-6 md:pb-0">
                <p className="text-slate-600 text-sm font-medium mb-2">Marital Status</p>
                <p className="text-slate-900 font-semibold">{status || "-"}</p>
              </div>
              <div className="border-b md:border-b-0 pb-6 md:pb-0">
                <p className="text-slate-500 text-sm font-medium mb-2">Business Owner</p>
                <p className="text-slate-900 font-semibold">{selectedApplication?.isBusinessOwner || draft?.isBusinessOwner || "No"}</p>
              </div>
              <div>
                <p className="text-slate-500 text-sm font-medium mb-2">Business Name</p>
                <p className="text-slate-900 font-semibold">{selectedApplication?.businessName || draft?.businessName || "-"}</p>
              </div>
            </div>
          </div>
        </div>
        </Reveal>

        {/* Uploaded Documents Section */}
        <Reveal>
        <div className="mb-8">
          <h2 className="text-2xl font-bold text-blue-900 mb-4">Uploaded Documents</h2>
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/30 p-6 md:p-8">
            <div className="grid gap-6 md:gap-8">
              {ALL_DOCUMENTS.map((doc) => {
                const key = doc.key;
                const label = doc.label;
                const files = draft?.files?.[key] ?? [];
                const submittedValue = selectedApplication?.[key as keyof SelectedApplication];
                const isMultiFile = doc.maxFiles > 1;

                if (files.length === 0 && !submittedValue) {
                  return null;
                }

                return (
                  <div key={key} className="border-b last:border-b-0 pb-6 last:pb-0">
                    <div className="flex items-center gap-3 mb-4">
                      <p className="text-slate-600 text-sm font-medium">{label}</p>
                      {isMultiFile && files.length > 0 && (
                        <span className="inline-flex items-center gap-1 bg-blue-100 text-blue-800 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                          {files.length} file{files.length !== 1 ? "s" : ""}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {files.length > 0 ? (
                        files.map((file, index) => {
                          const isImg = isImageAttachment(file.dataUrl || file.name, file.type);
                          const isPdf = isPdfAttachment(file.dataUrl || file.name, file.type);
                          const sizeLabel = formatFileSize(file.size);

                          return (
                            <div
                              key={`${key}-${file.name}-${index}`}
                              className="group relative rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs hover:shadow-md transition-shadow flex flex-col"
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewFile({
                                    name: file.name,
                                    url: file.dataUrl,
                                    isImage: isImg,
                                    isPdf,
                                  })
                                }
                                className="relative h-32 w-full bg-slate-50 border-b border-slate-100 flex items-center justify-center overflow-hidden text-left focus-visible:outline-2 focus-visible:outline-blue-600"
                                aria-label={`Preview ${file.name}`}
                              >
                                {isImg ? (
                                  <img
                                    src={file.dataUrl}
                                    alt={file.name}
                                    className="w-full h-full object-cover"
                                  />
                                ) : isPdf ? (
                                  <iframe
                                    src={file.dataUrl}
                                    title={file.name}
                                    className="w-full h-full border-0 pointer-events-none bg-white"
                                  />
                                ) : (
                                  <div className="flex flex-col items-center gap-1.5 text-slate-500">
                                    <FileText className="w-8 h-8" aria-hidden="true" />
                                    <span className="text-xs font-medium uppercase">Attachment</span>
                                  </div>
                                )}
                                <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white">
                                  <Eye className="w-3 h-3" aria-hidden="true" />
                                  Preview
                                </span>
                              </button>

                              <div className="p-3 flex items-center justify-between gap-2">
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-semibold text-slate-900 truncate" title={file.name}>
                                    {file.name}
                                  </p>
                                  <div className="flex items-center gap-2 mt-0.5 text-[11px] text-slate-500 tabular-nums">
                                    <span className="uppercase font-medium text-blue-700">
                                      {isPdf ? "PDF" : isImg ? "IMG" : "FILE"}
                                    </span>
                                    {sizeLabel && <span>{sizeLabel}</span>}
                                  </div>
                                </div>

                                <button
                                  type="button"
                                  onClick={() => handleDeleteFile(key, index)}
                                  className="icon-hit-target shrink-0 rounded-full p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                  aria-label={`Delete ${file.name}`}
                                  title="Delete file"
                                >
                                  <X className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            </div>
                          );
                        })
                      ) : submittedValue ? (
                        String(submittedValue)
                          .split(",")
                          .map((rawUrl) => rawUrl.trim())
                          .filter(Boolean)
                          .map((singleUrl, idx) => {
                            const isImg = isImageAttachment(singleUrl);
                            const isPdf = isPdfAttachment(singleUrl);
                            const displayName = shortenLinkLabel(singleUrl);

                            return (
                              <div
                                key={`${key}-submitted-${idx}`}
                                className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs flex flex-col"
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setPreviewFile({
                                      name: label,
                                      url: singleUrl,
                                      isImage: isImg,
                                      isPdf,
                                    })
                                  }
                                  className="relative h-32 w-full bg-slate-50 border-b border-slate-100 flex items-center justify-center overflow-hidden text-left"
                                >
                                  {isImg ? (
                                    <img
                                      src={singleUrl}
                                      alt={label}
                                      className="w-full h-full object-cover"
                                    />
                                  ) : isPdf ? (
                                    <iframe
                                      src={singleUrl}
                                      title={label}
                                      className="w-full h-full border-0 pointer-events-none bg-white"
                                    />
                                  ) : (
                                    <FileText className="w-8 h-8 text-slate-500" aria-hidden="true" />
                                  )}
                                  <span className="absolute bottom-2 right-2 inline-flex items-center gap-1 rounded-md bg-slate-900/75 px-2 py-1 text-[11px] font-medium text-white">
                                    <Eye className="w-3 h-3" aria-hidden="true" />
                                    Preview
                                  </span>
                                </button>
                                <div className="p-3 flex items-center justify-between gap-2">
                                  <p className="text-xs font-medium text-slate-700 truncate" title={singleUrl}>
                                    {displayName}
                                  </p>
                                  <a
                                    href={singleUrl}
                                    download
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="shrink-0 text-blue-700 hover:text-blue-900 p-1"
                                    aria-label={`Download ${label}`}
                                  >
                                    <Download className="w-4 h-4" aria-hidden="true" />
                                  </a>
                                </div>
                              </div>
                            );
                          })
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        </Reveal>

        {/* Review Notice Section */}
        <Reveal>
        <div className="mb-8">
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-6 md:p-8 flex gap-4">
            <AlertCircle className="w-6 h-6 text-amber-600 shrink-0 mt-1" />
            <div>
              <p className="text-amber-900 font-semibold mb-2">Review Your Application</p>
              <p className="text-amber-800 text-sm">
                Please review all information and uploaded documents carefully before submitting. Once submitted, your application will proceed to verification and evaluation.
              </p>
            </div>
          </div>
        </div>
        </Reveal>

        {/* Progress Indicator */}
        {submitting ? (
          <div className="mb-8 bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/30 p-6 md:p-8" role="status">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-center gap-3">
                <Loader2 className="w-5 h-5 text-blue-700 animate-spin" aria-hidden="true" />
                <span className="text-blue-800 font-semibold">{progressLabel || "Processing..."}</span>
              </div>
              <span className="text-slate-700 text-sm font-semibold tabular-nums">{progress}%</span>
            </div>
            <progress
              value={progress}
              max={100}
              aria-label="Application submission progress"
              className="w-full h-2.5 rounded-full overflow-hidden accent-blue-700 [&::-webkit-progress-bar]:bg-slate-200 [&::-webkit-progress-value]:bg-blue-700 [&::-moz-progress-bar]:bg-blue-700"
            />
          </div>
        ) : null}

        {/* Error Message */}
        {submitError ? (
          <div role="alert" className="mb-8 bg-red-50 border border-red-200 rounded-xl p-6 md:p-8 flex gap-4">
            <AlertCircle className="w-6 h-6 text-red-600 shrink-0 mt-1" aria-hidden="true" />
            <div>
              <p className="text-red-900 font-semibold mb-2">Submission Error</p>
              <p className="text-red-800 text-sm max-w-prose">{submitError}</p>
              {validationErrors.length > 0 && (
                <ul className="mt-3 list-disc list-inside text-red-800 text-sm">
                  {validationErrors.map((doc) => (
                    <li key={doc}>{doc}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        ) : null}

        {/* Success Modal */}
        <Modal
          open={Boolean(submitSuccess)}
          onClose={() => setSubmitSuccess("")}
          dismissible={false}
          size="sm"
          labelledBy="submit-success-title"
        >
          <div className="p-8 text-center">
            <div className="mx-auto mb-4 inline-flex h-16 w-16 items-center justify-center rounded-full bg-green-100">
              <CheckCircle className="w-8 h-8 text-green-600" aria-hidden="true" />
            </div>
            <h3 id="submit-success-title" className="text-2xl font-bold text-slate-900 mb-2">Submitted Successfully</h3>
            <p className="text-sm text-slate-600 max-w-prose">{submitSuccess}</p>
          </div>
        </Modal>

        {/* Action Buttons */}
        <Reveal>
        <div className="sticky bottom-0 md:sticky md:bottom-auto bg-white md:bg-transparent rounded-t-2xl md:rounded-none shadow-2xl md:shadow-none p-6 safe-bottom md:p-0 flex flex-col-reverse md:flex-row md:justify-end gap-3 md:gap-4">
          <button
            type="button"
            onClick={() => router.back()}
            disabled={submitting}
            className="min-h-11 px-6 py-3 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Back
          </button>

          <button
            type="button"
            onClick={async () => {
              const currentDraft = draft ?? (await getDraft());
              const saveEmail = currentDraft?.email || email;
              if (saveEmail) {
                await notifyApplicant(
                  saveEmail,
                  "Draft Applicant",
                  "Your application draft was saved and can be continued later.",
                );
              }
              router.push("/form/draft");
            }}
            disabled={submitting}
            className="min-h-11 px-6 py-3 rounded-xl border border-slate-300 text-slate-700 font-semibold hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            Save as Draft
          </button>

          <button
            type="button"
            onClick={() => setShowSubmitConfirm(true)}
            disabled={submitting}
            style={{ display: isUnderReview || submitting ? "none" : "flex" }}
            className="min-h-11 px-6 py-3 rounded-xl bg-blue-700 text-white font-semibold hover:bg-blue-800 transition-colors disabled:opacity-50 disabled:cursor-not-allowed items-center justify-center gap-2"
          >
            <span>{submitting ? "Submitting Application..." : "Submit"}</span>
          </button>
        </div>
        </Reveal>

        <Modal open={showSubmitConfirm} onClose={() => setShowSubmitConfirm(false)} size="sm" labelledBy="submit-confirm-title">
          <div className="p-6">
            <h3 id="submit-confirm-title" className="text-lg font-semibold text-slate-900">Submit Application?</h3>
            <p className="mt-3 text-sm text-slate-600 max-w-prose">
              Are you sure you want to submit your application? Once submitted, you can only edit it if an admin returns it for revision. Verification may take 3–7 business days.
            </p>
            <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowSubmitConfirm(false)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSubmitConfirm(false);
                  void handleSubmit("Under Review");
                }}
                className="min-h-11 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Submit
              </button>
            </div>
          </div>
        </Modal>

        <Modal
          open={Boolean(previewFile)}
          onClose={() => setPreviewFile(null)}
          size="lg"
          labelledBy="file-preview-title"
        >
          {previewFile && (
            <div className="p-6">
              <div className="flex items-center justify-between gap-4 mb-4">
                <h3 id="file-preview-title" className="text-lg font-semibold text-slate-900 truncate">
                  {previewFile.name}
                </h3>
                <div className="flex items-center gap-2 shrink-0">
                  <a
                    href={previewFile.url}
                    download={previewFile.name}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    Download
                  </a>
                  <button
                    type="button"
                    onClick={() => setPreviewFile(null)}
                    className="min-h-10 rounded-lg bg-slate-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-slate-800"
                  >
                    Close
                  </button>
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex items-center justify-center">
                {previewFile.isImage ? (
                  <img
                    src={previewFile.url}
                    alt={previewFile.name}
                    className="max-h-[70vh] w-auto object-contain"
                  />
                ) : previewFile.isPdf ? (
                  <iframe
                    src={previewFile.url}
                    title={previewFile.name}
                    className="w-full h-[70vh] border-0 bg-white"
                  />
                ) : (
                  <div className="p-10 text-center text-slate-600">
                    <FileText className="w-10 h-10 mx-auto mb-2 text-slate-400" aria-hidden="true" />
                    <p className="text-sm">Preview is not available for this file type. Use Download above.</p>
                  </div>
                )}
              </div>
            </div>
          )}
        </Modal>
        
      </div>
    </div>
  );
}
