"use client";

import Link from "next/link";
import { ChangeEvent, useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import Reveal from "@/components/shared/Reveal";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Modal from "@/components/shared/Modal";
import { getObjectWithFallback, setObjectWithFallback } from "@/utilities/idb";
import Fetch_to from "@/utilities/Fetch_to";
import {
  ALL_DOCUMENTS,
  DOCUMENT_KEY_TO_LABEL,
  DOCUMENT_MAX_FILES,
  MAX_FILE_SIZE,
  ALLOWED_MIME_TYPES,
  isDocumentRequired,
} from "@/lib/documents";

const DRAFTS_KEY = "eteeap-application-drafts";
const REVIEW_ROUTE = "/form/reviewapplication";

type StoredFile = {
  name: string;
  type: string;
  size: number;
  dataUrl: string;
};

type DraftApplication = {
  applicantName: string;
  email: string;
  isBusinessOwner: string;
  businessName: string;
  programName: string;
  files: Record<string, StoredFile[]>;
};

function formatBytes(bytes: number) {
  if (!bytes) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** i).toFixed(i === 0 ? 0 : 1)} ${units[i]}`;
}

function sizeBadge(size: number) {
  const isBig = size > MAX_FILE_SIZE;
  return (
    <span
      className={`ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums ${
        isBig ? "bg-red-100 text-red-700" : "bg-green-100 text-green-700"
      }`}
    >
      {formatBytes(size)}
    </span>
  );
}

function fileToDataUrl(file: File) {
  return new Promise<StoredFile>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        name: file.name,
        type: file.type,
        size: file.size,
        dataUrl: String(reader.result ?? ""),
      });
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function filesToStoredFiles(files: FileList | File[] | null) {
  if (!files || files.length === 0) return [];
  const fileArray = Array.isArray(files) ? files : Array.from(files);
  return Promise.all(fileArray.map(fileToDataUrl));
}

type ProgramDetailsProps = {
  programName: string;
  applicantName: string;
  email: string;
  statusMarital: boolean;
  isBusinessOwner?: string;
};

function ProgramDetails({ programName, applicantName, email, statusMarital, isBusinessOwner }: ProgramDetailsProps) {
  const reduced = useReducedMotion();
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [isBus, setIsBus] = useState(isBusinessOwner ?? "No");
  const [isBusStatus, setIsBusStatus] = useState((isBusinessOwner ?? "No") === "Yes");
  const [savedFiles, setSavedFiles] = useState<Record<string, StoredFile[]>>({});
  const [selectedFiles, setSelectedFiles] = useState<Record<string, File[]>>({});
  const [, setFileCounts] = useState<Record<string, number>>({
    employmentCertificate: 0,
    certificates: 0,
  });
  const router = useRouter();

  const updateFileCount = (fieldId: string, savedLength: number, selectedLength: number) => {
    if ((DOCUMENT_MAX_FILES[fieldId] ?? 1) <= 1) return;
    setFileCounts((prev) => ({ ...prev, [fieldId]: savedLength + selectedLength }));
  };

  const handleRemoveSavedFile = (fieldId: string, fileIndex: number) => {
    setSavedFiles((prev) => {
      const fieldFiles = prev[fieldId] ?? [];
      const updatedFiles = fieldFiles.filter((_, index) => index !== fileIndex);
      const next = { ...prev };
      if (updatedFiles.length > 0) {
        next[fieldId] = updatedFiles;
      } else {
        delete next[fieldId];
      }
      updateFileCount(fieldId, updatedFiles.length, selectedFiles[fieldId]?.length ?? 0);
      return next;
    });
  };

  const handleRemoveSelectedFile = (fieldId: string, fileIndex: number) => {
    setSelectedFiles((prev) => {
      const fieldFiles = prev[fieldId] ?? [];
      const updatedFiles = fieldFiles.filter((_, index) => index !== fileIndex);
      const next = { ...prev };
      if (updatedFiles.length > 0) {
        next[fieldId] = updatedFiles;
      } else {
        delete next[fieldId];
      }
      updateFileCount(fieldId, savedFiles[fieldId]?.length ?? 0, updatedFiles.length);
      return next;
    });
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, files } = event.target;
    if (!name || !files) return;

    const fileArray = Array.from(files);
    for (const file of fileArray) {
      if (!ALLOWED_MIME_TYPES.includes(file.type)) {
        setError(`"${file.name}" is not an accepted file type. Please upload PDF, JPG, or PNG files only.`);
        (event.target as HTMLInputElement).value = "";
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setError(`"${file.name}" exceeds the 5MB file size limit.`);
        (event.target as HTMLInputElement).value = "";
        return;
      }
    }

    const limit = DOCUMENT_MAX_FILES[name] ?? 1;
    const currentFiles = selectedFiles[name] ?? [];
    const existingSavedFiles = savedFiles[name] ?? [];
    const combinedCount = existingSavedFiles.length + currentFiles.length + fileArray.length;
    const combinedFiles = [...currentFiles, ...fileArray];

    if (limit > 1) {
      if (combinedCount > limit) {
        const allowedNewFiles = combinedFiles.slice(0, Math.max(0, limit - existingSavedFiles.length));
        setSelectedFiles((prev) => ({ ...prev, [name]: allowedNewFiles }));
        setFileCounts((prev) => ({ ...prev, [name]: existingSavedFiles.length + allowedNewFiles.length }));
        setError(`${DOCUMENT_KEY_TO_LABEL[name] ?? name} supports up to ${limit} files.`);
        const target = event.target as HTMLInputElement;
        target.value = "";
        return;
      }
      setSelectedFiles((prev) => ({ ...prev, [name]: combinedFiles }));
      updateFileCount(name, existingSavedFiles.length, combinedFiles.length);
      setError("");
      const target = event.target as HTMLInputElement;
      target.value = "";
      return;
    }

    setSelectedFiles((prev) => ({ ...prev, [name]: fileArray.slice(0, 1) }));
    setSavedFiles((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
    setError("");
    const target = event.target as HTMLInputElement;
    target.value = "";
  };

  // Load saved draft on component mount
  useEffect(() => {
    if (typeof window === "undefined") return;
    void (async () => {
      const draftsJson = await getObjectWithFallback<DraftApplication[]>(DRAFTS_KEY);
      const drafts = Array.isArray(draftsJson) ? draftsJson : [];
      const draft = drafts.find((d) => d.programName === programName);
      if (!draft) return;
      setSavedFiles(draft.files ?? {});
      setFileCounts({
        employmentCertificate: draft.files?.employmentCertificate?.length ?? 0,
        certificates: draft.files?.certificates?.length ?? 0,
      });
      if (draft.businessName) {
        const businessInput = document.querySelector('input[name="businessName"]') as HTMLInputElement;
        if (businessInput) businessInput.value = draft.businessName;
      }
      if (draft.isBusinessOwner) {
        setIsBus(draft.isBusinessOwner);
      }
    })();
  }, [programName]);

  const [signupIndustry, setSignupIndustry] = useState("");
  const [signupCompanyName, setSignupCompanyName] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        let res = await Fetch_to("/services/jwt/verify", {});
        if (!res.success && typeof window !== "undefined") {
          const token = localStorage.getItem("authToken") || sessionStorage.getItem("authToken");
          if (token) {
            res = await Fetch_to("/services/jwt/verify", {}, { Authorization: `Bearer ${token}` });
          }
        }
        const userRecord = res.success ? res.data?.message?.final_data?.data?.[0] : null;
        if (active && userRecord) {
          if (userRecord.is_business_owner === "Yes" || userRecord.is_business_owner === "No") {
            setIsBus(userRecord.is_business_owner);
          }
          if (typeof userRecord.industry === "string") {
            setSignupIndustry(userRecord.industry);
          }
          if (typeof userRecord.company_name === "string") {
            setSignupCompanyName(userRecord.company_name);
          }
        }
      } catch {
        // non-critical
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (isBus === "Yes") {
      setIsBusStatus(true);
    } else {
      setIsBusStatus(false);
    }
  }, [isBus]);

  const formRef = useRef<HTMLFormElement>(null);

  const saveDraft = async () => {
    const formElement = formRef.current;
    if (!formElement) return;

    setError("");
    setIsSaving(true);

    try {
      const fileEntries = ALL_DOCUMENTS.map((doc) => doc.key);
      const invalidSelection = fileEntries.find((key) => {
        const limit = DOCUMENT_MAX_FILES[key] ?? 1;
        const selected = selectedFiles[key] ?? [];
        const saved = savedFiles[key]?.length ?? 0;
        return limit > 1 && selected.length + saved > limit;
      });

      if (invalidSelection) {
        setError(`${DOCUMENT_KEY_TO_LABEL[invalidSelection] ?? invalidSelection} can only have up to ${DOCUMENT_MAX_FILES[invalidSelection]} files.`);
        setIsSaving(false);
        return;
      }

      const files = await Promise.all(
        fileEntries.map(async (key) => {
          const input = formElement.elements.namedItem(key);
          const fileList = input instanceof HTMLInputElement ? input.files : null;
          const domFiles = fileList ? Array.from(fileList) : [];
          const existingStored = savedFiles[key] ?? [];
          const selected = selectedFiles[key] ?? domFiles;
          const limit = DOCUMENT_MAX_FILES[key] ?? 1;
          const selectedStoredFiles = await filesToStoredFiles(selected);
          const combinedStoredFiles = limit > 1
            ? [...existingStored, ...selectedStoredFiles].slice(0, limit)
            : selectedStoredFiles.length > 0
              ? selectedStoredFiles
              : existingStored;

          return [key, combinedStoredFiles.length > 0 ? combinedStoredFiles : existingStored] as const;
        }),
      );

      const draft: DraftApplication = {
        applicantName,
        email,
        programName,
        isBusinessOwner:
          (
            formElement.elements.namedItem("isBusinessOwner") as HTMLSelectElement | null
          )?.value ?? "No",
        businessName:
          (
            formElement.elements.namedItem("businessName") as HTMLInputElement | null
          )?.value ?? "",
        files: Object.fromEntries(files),
      };

      const existing = await getObjectWithFallback<DraftApplication[]>(DRAFTS_KEY);
      const drafts: DraftApplication[] = Array.isArray(existing) ? existing : [];
      const idx = drafts.findIndex((d) => d.programName === draft.programName);
      if (idx >= 0) {
        drafts[idx] = draft;
      } else {
        drafts.push(draft);
      }
      await setObjectWithFallback(DRAFTS_KEY, drafts);
      await setObjectWithFallback("selected-application", draft);
      router.push(REVIEW_ROUTE);
    } catch (draftError) {
      const message = draftError instanceof Error ? draftError.message : String(draftError);
      const isStorageBlocked = /quota|denied|unavailable|privacy/i.test(message);
      setError(
        isStorageBlocked
          ? "Your browser storage is unavailable (private/incognito mode may block it). Switch to a normal browser tab and try again."
          : `Unable to save the draft files: ${message}`,
      );
      console.error(draftError);
    } finally {
      setIsSaving(false);
    }
  };

  const documentFields = ALL_DOCUMENTS.map((doc) => {
    const isDocMarried = doc.key === "marriageCertificate";
    const isDocBusiness = doc.key === "businessRegistration";
    const isDocEmployment = doc.key === "employmentCertificate";
    const show = isDocMarried
      ? statusMarital
      : isDocBusiness
        ? isBusStatus
        : isDocEmployment
          ? !isBusStatus
          : true;
    const isRequired = isDocEmployment
      ? !isBusStatus
      : isDocumentRequired(doc.key, {
          isMarried: statusMarital,
          isBusinessOwner: isBusStatus,
        });
    return {
      id: doc.key,
      label: doc.label,
      required: isRequired,
      multiple: doc.maxFiles > 1,
      maxFiles: doc.maxFiles,
      accept: doc.key === "picture" ? "image/*" : ".pdf, .jpg, .jpeg, .png",
      note: doc.note || "Click to select file",
      show,
    };
  });

  return (
    <div className="max-w-5xl mx-auto px-6 pt-8 pb-20 sm:pt-28">
      <Link
        href="/courses"
        className="inline-flex min-h-11 items-center mb-8 px-4 py-2 rounded-xl bg-blue-600 text-white font-medium hover:bg-blue-700 transition-colors"
      >
        Back to Programs
      </Link>

      <SectionEyebrow className="text-center">Application</SectionEyebrow>
      <SectionHeading>
        {programName ? `Apply for ${programName}` : "ETEEAP Program Application"}
      </SectionHeading>
      <p className="text-center text-sm text-slate-600 mb-6">
        Applicant: {applicantName || "Unnamed user"}
      </p>

      <form ref={formRef} onSubmit={(event) => { event.preventDefault(); saveDraft(); }} className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-6 space-y-6">
        <input type="hidden" name="isBusinessOwner" value={isBus} />
        <input type="hidden" name="businessName" value={signupCompanyName} />
        <input type="hidden" name="industryCategory" value={signupIndustry} />

        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
            Employment / Business Details (from Sign Up)
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
            <div>
              <span className="text-slate-500 block text-xs">Business Owner</span>
              <span className="font-semibold text-slate-900">{isBus}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-xs">Industry</span>
              <span className="font-semibold text-slate-900">{signupIndustry || "Not set"}</span>
            </div>
            <div>
              <span className="text-slate-500 block text-xs">
                {isBusStatus ? "Business Name" : "Company / Business Name"}
              </span>
              <span className="font-semibold text-slate-900">{signupCompanyName || "Not set"}</span>
            </div>
          </div>
        </div>

        <div className="mt-6 mb-4">
          <SectionEyebrow>Documents</SectionEyebrow>
          <h2 className="text-xl font-semibold text-blue-800">
            Upload Documents
          </h2>
          <Reveal>
            <div className="mt-3 p-4 bg-blue-50 border border-blue-200 rounded-md">
              <p className="font-semibold text-blue-900 mb-2">Requirements:</p>
              <ul className="text-sm text-gray-700 space-y-1 list-disc list-inside">
                <li>All required documents must be submitted</li>
                <li>Accepted file formats: PDF, JPG, PNG</li>
                <li>Maximum file size: 5MB per file</li>
                <li>Before uploading documents, rename them so the admin can review them properly.</li>
                {statusMarital && <li>Marriage certificate required (you are married)</li>}
                {!statusMarital && <li>Marriage certificate NOT required (you are not married)</li>}
                {isBusStatus && <li>Business registration required &amp; Certificate of Employment hidden (you are a business owner)</li>}
                {!isBusStatus && <li>Certificate of Employment required &amp; Business registration hidden (you are not a business owner)</li>}
              </ul>
            </div>
          </Reveal>
        </div>

        <Reveal delay={0.1}>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {documentFields.map((field) => (
            <motion.div
              key={field.id}
              style={{ display: field.show ? "block" : "none" }}
              whileHover={reduced ? undefined : { y: -2, boxShadow: "0 4px 12px rgba(0,0,0,0.06)" }}
              className="border-dashed border-2 rounded-md p-4 text-left flex flex-col border-gray-300 bg-white"
            >
              <label className="font-medium block mb-2" htmlFor={field.id}>
                {field.label}
                {field.required ? (
                  <span className="text-red-500"> *</span>
                ) : null}
                {field.maxFiles > 1 ? ` (${field.maxFiles} max)` : null}
                {savedFiles[field.id]?.length ? <span className="ml-2 text-xs text-green-600 font-semibold">(✓ Saved)</span> : null}
              </label>
              {field.maxFiles > 1 ? (
                <>
                  <input
                    id={field.id}
                    name={field.id}
                    type="file"
                    multiple
                    accept={field.accept ?? ".pdf, .jpg, .jpeg, .png"}
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <button
                    type="button"
                    onClick={() => document.getElementById(field.id)?.click()}
                    className="mx-auto min-h-11 rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-200 transition-colors"
                  >
                    Add file(s)
                  </button>
                  <p className="text-xs text-slate-600 mt-2 tabular-nums">{(savedFiles[field.id]?.length ?? 0) + (selectedFiles[field.id]?.length ?? 0)}/{field.maxFiles} selected</p>
                </>
              ) : (
                <>
                  {((savedFiles[field.id]?.length ?? 0) + (selectedFiles[field.id]?.length ?? 0)) === 0 ? (
                    <>
                      <input
                        id={field.id}
                        name={field.id}
                        type="file"
                        multiple={false}
                        accept={field.accept ?? ".pdf, .jpg, .jpeg, .png"}
                        onChange={handleFileChange}
                        className="mx-auto text-sm cursor-pointer max-w-full file:mr-3 file:min-h-10 file:rounded-lg file:border-0 file:bg-blue-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-blue-700 hover:file:bg-blue-100"
                      />
                      <p className="text-xs text-slate-600 mt-2">{field.note}</p>
                    </>
                  ) : null}
                </>
              )}
              {(savedFiles[field.id]?.length ?? 0) > 0 || (selectedFiles[field.id]?.length ?? 0) > 0 ? (
                <div className="mt-3 space-y-2 text-left">
                  {(savedFiles[field.id] ?? []).map((file, index) => (
                    <div key={`saved-${field.id}-${file.name}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                      <div className="flex-1 min-w-0">
                        <span className="truncate block text-slate-900">{file.name}</span>
                        <span className="text-xs text-slate-600">Saved</span>
                        {sizeBadge(file.size)}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSavedFile(field.id, index)}
                        aria-label={`Remove ${file.name}`}
                        className="icon-hit-target w-8 h-8 rounded-lg inline-flex items-center justify-center text-red-600 hover:bg-red-50 hover:text-red-800 transition-colors"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                  {(selectedFiles[field.id] ?? []).map((file, index) => (
                    <div key={`selected-${field.id}-${file.name}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                      <div className="flex-1 min-w-0">
                        <span className="truncate block text-slate-900">{file.name}</span>
                        <span className="text-xs text-slate-600">New</span>
                        {sizeBadge(file.size)}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveSelectedFile(field.id, index)}
                        aria-label={`Remove ${file.name}`}
                        className="icon-hit-target w-8 h-8 rounded-lg inline-flex items-center justify-center text-red-600 hover:bg-red-50 hover:text-red-800 transition-colors"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              ) : null}
            </motion.div>
          ))}
        </div>
        </Reveal>

        <div className="mt-6 text-center">
          <button
            type="submit"
            disabled={isSaving}
            className="min-h-11 px-6 py-2.5 rounded-xl bg-blue-800 text-white font-semibold hover:bg-blue-700 cursor-pointer disabled:opacity-60 transition-colors"
          >
            {isSaving ? "Saving..." : "Review Application"}
          </button>
        </div>
      </form>

      <Modal open={Boolean(error)} onClose={() => setError("")} size="sm" labelledBy="upload-error-title">
        <div className="p-6">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-5 w-5 text-red-600" aria-hidden="true">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </div>
            <div>
              <h3 id="upload-error-title" className="text-lg font-semibold text-slate-900">Upload Error</h3>
              <p className="mt-2 text-sm text-slate-600 max-w-prose">{error}</p>
            </div>
          </div>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              onClick={() => setError("")}
              className="min-h-11 rounded-xl bg-slate-900 px-5 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              OK
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default ProgramDetails;
