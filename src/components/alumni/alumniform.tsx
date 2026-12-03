"use client";

import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  FileText,
  Globe,
  Lock,
  Upload,
  CheckCircle2,
  Clock,
  AlertTriangle,
  XCircle,
  Plus,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import Fetch_to from "@/utilities/Fetch_to";
import { useAuth } from "@/context/AuthContext";
import Reveal from "@/components/shared/Reveal";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Modal from "@/components/shared/Modal";
import Combobox from "@/components/shared/Combobox";
import Skeleton from "@/components/shared/Skeleton";
import { INDUSTRY_OPTIONS, SEX_OPTIONS } from "@/lib/industries";
import { supportedPrograms } from "@/lib/programs";
import {
  type AlumniProfile,
  type PrivacySettings,
  type PrivacyVisibility,
  type VerificationStatus,
  type WorkExperience,
  DEFAULT_PRIVACY_SETTINGS,
  sanitizeHttpUrl,
  GRADUATION_YEAR_OPTIONS,
  VERIFICATION_STATUS_META,
  computeFullName,
  mergePrivacySettings,
  normalizeVerificationStatus,
} from "@/lib/alumni";

const CERTIFICATE_OPTIONS = [
  "Not on the list",
  "TESDA NC II",
  "TESDA NC III",
  "Professional License (PRC)",
  "Civil Service Eligibility",
  "Training Certificate",
];

const STATUS_BADGE_STYLES: Record<
  VerificationStatus,
  { container: string; badge: string; icon: typeof Clock }
> = {
  pending_verification: {
    container: "bg-amber-50 border-amber-200 text-amber-900",
    badge: "bg-amber-100 text-amber-800 border-amber-300",
    icon: Clock,
  },
  verified: {
    container: "bg-emerald-50 border-emerald-200 text-emerald-900",
    badge: "bg-emerald-100 text-emerald-800 border-emerald-300",
    icon: CheckCircle2,
  },
  needs_revision: {
    container: "bg-orange-50 border-orange-200 text-orange-900",
    badge: "bg-orange-100 text-orange-800 border-orange-300",
    icon: AlertTriangle,
  },
  rejected: {
    container: "bg-red-50 border-red-200 text-red-900",
    badge: "bg-red-100 text-red-800 border-red-300",
    icon: XCircle,
  },
};

interface PrivacyToggleProps {
  field: string;
  value: PrivacyVisibility;
  onChange: (field: string, next: PrivacyVisibility) => void;
  label?: string;
}

function PrivacyToggle({ field, value, onChange, label }: PrivacyToggleProps) {
  const isPublic = value === "public";
  return (
    <button
      type="button"
      onClick={() => onChange(field, isPublic ? "private" : "public")}
      aria-label={`${label ?? field} visibility: ${isPublic ? "Public" : "Private"}. Click to switch.`}
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold border transition-colors ${
        isPublic
          ? "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100"
          : "bg-slate-100 text-slate-700 border-slate-300 hover:bg-slate-200"
      }`}
    >
      {isPublic ? (
        <>
          <Globe className="w-3 h-3" aria-hidden="true" />
          <span>Public</span>
        </>
      ) : (
        <>
          <Lock className="w-3 h-3" aria-hidden="true" />
          <span>Private</span>
        </>
      )}
    </button>
  );
}

function FieldLabel({
  htmlFor,
  label,
  required,
  privacyField,
  privacySettings,
  onPrivacyChange,
}: {
  htmlFor?: string;
  label: string;
  required?: boolean;
  privacyField: string;
  privacySettings: PrivacySettings;
  onPrivacyChange: (field: string, next: PrivacyVisibility) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-1.5">
      <label htmlFor={htmlFor} className="block text-xs font-semibold text-slate-700">
        {label}
        {required && <span className="text-red-600 ml-0.5">*</span>}
      </label>
      <PrivacyToggle
        field={privacyField}
        value={privacySettings[privacyField] ?? DEFAULT_PRIVACY_SETTINGS[privacyField] ?? "public"}
        onChange={onPrivacyChange}
        label={label}
      />
    </div>
  );
}

export default function JoinAlumniPage() {
  const reduced = useReducedMotion();
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    email: authEmail,
    fullName: authFullName,
    phone: authPhone,
    profilePicture: authProfilePicture,
    role: authRole,
    isAdmin,
    loading: authLoading,
  } = useAuth();

  const [loading, setLoading] = useState(false);
  const [uploadingPicture, setUploadingPicture] = useState(false);
  const [savingDraft, setSavingDraft] = useState(false);

  // Image Cropping & Adjustment modal state
  const CROP_VIEW_SIZE = 280;
  const CROP_EXPORT_SIZE = 512;
  const [showCropModal, setShowCropModal] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState<string | null>(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [isDraggingCrop, setIsDraggingCrop] = useState(false);
  const cropCanvasRef = useRef<HTMLCanvasElement>(null);
  const cropImgRef = useRef<HTMLImageElement | null>(null);
  const cropDragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [existingProfile, setExistingProfile] = useState<"checking" | "none" | "exists">("checking");
  const [isEditMode, setIsEditMode] = useState(false);
  const [verificationStatus, setVerificationStatus] = useState<VerificationStatus>("pending_verification");
  const [adminRemarks, setAdminRemarks] = useState<string | null>(null);

  const [showSubmissionInfoModal, setShowSubmissionInfoModal] = useState(false);
  const [infoModalMessage, setInfoModalMessage] = useState("");
  const [showDraftConfirm, setShowDraftConfirm] = useState(false);
  const [isAutoFilled, setIsAutoFilled] = useState(false);

  // Section 1: Personal Information
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [firstName, setFirstName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [lastName, setLastName] = useState("");
  const [dateOfBirth, setDateOfBirth] = useState("");
  const [sex, setSex] = useState("");
  const [profilePicture, setProfilePicture] = useState("");
  const [location, setLocation] = useState("");

  // Section 2: Academic Information
  const [program, setProgram] = useState("");
  const [graduationYear, setGraduationYear] = useState("");
  const [academicAwards, setAcademicAwards] = useState("");

  // Section 3: Employment Information
  const [currentPosition, setCurrentPosition] = useState("");
  const [companyName, setCompanyName] = useState("");
  const [industryCategory, setIndustryCategory] = useState("");
  const [workExperiences, setWorkExperiences] = useState<WorkExperience[]>([]);
  const [currentWork, setCurrentWork] = useState<WorkExperience>({
    company_name: "",
    job_position: "",
    industry_category: "",
    start_date: "",
    end_date: "",
    description: "",
  });

  // Section 4: Professional Information
  const [skills, setSkills] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState("");
  const [certificates, setCertificates] = useState<string[]>([]);
  const [selectedCertificate, setSelectedCertificate] = useState("");
  const [customCertificate, setCustomCertificate] = useState("");
  const [aboutMe, setAboutMe] = useState("");
  const [linkedinUrl, setLinkedinUrl] = useState("");

  // Per-field Privacy Settings
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>({
    ...DEFAULT_PRIVACY_SETTINGS,
  });

  // Role gate: redirect applicants to /myprofile (allow 'alumni' and 'admin')
  useEffect(() => {
    if (authLoading) return;
    if (authEmail && authRole === "applicant" && !isAdmin) {
      router.replace("/myprofile");
    }
  }, [authLoading, authEmail, authRole, isAdmin, router]);

  // Load existing alumni profile if present
  useEffect(() => {
    if (authLoading) return;
    if (!authEmail) {
      setExistingProfile("none");
      return;
    }
    if (authRole === "applicant" && !isAdmin) {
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
          const active = data[0];
          if (active) {
            setExistingProfile("exists");
            setIsEditMode(true);
            setVerificationStatus(normalizeVerificationStatus(active.verification_status));
            setAdminRemarks(active.admin_remarks || active.remarks || null);

            setUsername(active.username || active.nickname || "");
            setEmail(active.email || authEmail || "");
            setContactNumber(active.contact_number || authPhone || "");

            if (active.first_name || active.last_name) {
              setFirstName(active.first_name || "");
              setMiddleName(active.middle_name || "");
              setLastName(active.last_name || "");
            } else if (active.full_name || authFullName) {
              const parts = (active.full_name || authFullName).trim().split(/\s+/);
              setFirstName(parts[0] || "");
              if (parts.length > 2) {
                setMiddleName(parts.slice(1, -1).join(" "));
                setLastName(parts[parts.length - 1] || "");
              } else if (parts.length === 2) {
                setLastName(parts[1] || "");
              }
            }

            setDateOfBirth(active.date_of_birth || active.birthday || "");
            setSex(active.sex || "");
            setProfilePicture(active.profile_picture || authProfilePicture || "");
            setLocation(active.location || "");

            const progs = Array.isArray(active.programs) ? active.programs : [];
            if (progs.length > 0) setProgram(String(progs[0]));
            setGraduationYear(active.graduation_year || "");
            setAcademicAwards(active.academic_awards || "");

            setCurrentPosition(active.current_position || "");
            setCompanyName(active.company_name || "");
            setIndustryCategory(active.industry_category || "");
            if (Array.isArray(active.work_experiences)) {
              setWorkExperiences(active.work_experiences);
            }

            if (Array.isArray(active.skills)) setSkills(active.skills);
            if (Array.isArray(active.certificates)) {
              setCertificates(active.certificates.map(String));
            }
            setAboutMe((active.about_me || active.experience || "").slice(0, 250));
            setLinkedinUrl(active.resume_url || active.linkedin_url || "");
            setPrivacySettings(mergePrivacySettings(active.privacy_settings));
            setIsAutoFilled(true);
          } else {
            setExistingProfile("none");
          }
        } else {
          setExistingProfile("none");
        }
      } catch {
        setExistingProfile("none");
      }
    };
    checkExisting();
  }, [authEmail, authFullName, authPhone, authProfilePicture, authRole, isAdmin, authLoading]);

  // Auto-fill defaults from AuthContext for new profiles
  useEffect(() => {
    if (!authLoading && !isAutoFilled && existingProfile === "none") {
      if (authEmail) setEmail(authEmail);
      if (authPhone) setContactNumber(authPhone);
      if (authProfilePicture) setProfilePicture(authProfilePicture);
      if (authFullName) {
        const parts = authFullName.trim().split(/\s+/);
        setFirstName(parts[0] || "");
        if (parts.length > 2) {
          setMiddleName(parts.slice(1, -1).join(" "));
          setLastName(parts[parts.length - 1] || "");
        } else if (parts.length === 2) {
          setLastName(parts[1] || "");
        }
      }
      if (authEmail || authFullName) {
        setIsAutoFilled(true);
      }
    }
  }, [authEmail, authFullName, authPhone, authProfilePicture, authLoading, isAutoFilled, existingProfile]);

  // Load saved draft on mount when no existing profile
  useEffect(() => {
    if (typeof window === "undefined" || existingProfile !== "none") return;
    const raw = window.localStorage.getItem("eteeap-alumni-draft");
    if (!raw) return;
    try {
      const draft = JSON.parse(raw);
      if (draft.username) setUsername(draft.username);
      if (draft.email) setEmail(draft.email);
      if (draft.contactNumber) setContactNumber(draft.contactNumber);
      if (draft.firstName) setFirstName(draft.firstName);
      if (draft.middleName) setMiddleName(draft.middleName);
      if (draft.lastName) setLastName(draft.lastName);
      if (draft.dateOfBirth) setDateOfBirth(draft.dateOfBirth);
      if (draft.sex) setSex(draft.sex);
      if (draft.profilePicture) setProfilePicture(draft.profilePicture);
      if (draft.location) setLocation(draft.location);
      if (draft.program) setProgram(draft.program);
      if (draft.graduationYear) setGraduationYear(draft.graduationYear);
      if (draft.academicAwards) setAcademicAwards(draft.academicAwards);
      if (draft.currentPosition) setCurrentPosition(draft.currentPosition);
      if (draft.companyName) setCompanyName(draft.companyName);
      if (draft.industryCategory) setIndustryCategory(draft.industryCategory);
      if (Array.isArray(draft.workExperiences)) setWorkExperiences(draft.workExperiences);
      if (Array.isArray(draft.skills)) setSkills(draft.skills);
      if (Array.isArray(draft.certificates)) setCertificates(draft.certificates);
      if (draft.aboutMe) setAboutMe(draft.aboutMe);
      if (draft.linkedinUrl) setLinkedinUrl(draft.linkedinUrl);
      if (draft.privacySettings) {
        setPrivacySettings(mergePrivacySettings(draft.privacySettings));
      }
    } catch {
      /* draft load skipped — non-critical */
    }
  }, [existingProfile]);

  const handlePrivacyChange = (field: string, next: PrivacyVisibility) => {
    setPrivacySettings((prev) => ({ ...prev, [field]: next }));
  };

  const clampCropOffset = (
    rawX: number,
    rawY: number,
    zoom: number,
    img: HTMLImageElement | null
  ) => {
    if (!img || !img.naturalWidth || !img.naturalHeight) {
      return { x: 0, y: 0 };
    }
    const baseScale = Math.max(
      CROP_VIEW_SIZE / img.naturalWidth,
      CROP_VIEW_SIZE / img.naturalHeight
    );
    const scale = baseScale * zoom;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const maxX = Math.max(0, (drawW - CROP_VIEW_SIZE) / 2);
    const maxY = Math.max(0, (drawH - CROP_VIEW_SIZE) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, rawX)),
      y: Math.min(maxY, Math.max(-maxY, rawY)),
    };
  };

  useEffect(() => {
    if (!showCropModal || !cropImageSrc) return;
    const img = new window.Image();
    img.onload = () => {
      cropImgRef.current = img;
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
    };
    img.src = cropImageSrc;
    return () => {
      cropImgRef.current = null;
    };
  }, [showCropModal, cropImageSrc]);

  useEffect(() => {
    if (!showCropModal) return;
    const canvas = cropCanvasRef.current;
    const img = cropImgRef.current;
    if (!canvas || !img || !img.naturalWidth || !img.naturalHeight) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const baseScale = Math.max(
      CROP_VIEW_SIZE / img.naturalWidth,
      CROP_VIEW_SIZE / img.naturalHeight
    );
    const scale = baseScale * cropZoom;
    const drawW = img.naturalWidth * scale;
    const drawH = img.naturalHeight * scale;
    const clamped = clampCropOffset(cropOffset.x, cropOffset.y, cropZoom, img);
    const drawX = (CROP_VIEW_SIZE - drawW) / 2 + clamped.x;
    const drawY = (CROP_VIEW_SIZE - drawH) / 2 + clamped.y;

    ctx.clearRect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    // Subtle circular crop guide overlay
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, CROP_VIEW_SIZE, CROP_VIEW_SIZE);
    ctx.arc(CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2 - 4, 0, Math.PI * 2, true);
    ctx.fillStyle = "rgba(15, 23, 42, 0.35)";
    ctx.fill("evenodd");

    ctx.beginPath();
    ctx.arc(CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2, CROP_VIEW_SIZE / 2 - 4, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.9)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }, [showCropModal, cropImageSrc, cropZoom, cropOffset]);

  const handlePictureSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    const allowedTypes = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
    if (!allowedTypes.includes(file.type)) {
      setErrorMessage("Only image files (JPG, PNG, WebP) are allowed.");
      return;
    }

    setErrorMessage("");
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
    }
    const objectUrl = URL.createObjectURL(file);
    setCropImageSrc(objectUrl);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
    setShowCropModal(true);
  };

  const handleCancelCrop = () => {
    if (uploadingPicture) return;
    setShowCropModal(false);
    if (cropImageSrc) {
      URL.revokeObjectURL(cropImageSrc);
    }
    setCropImageSrc(null);
    setCropZoom(1);
    setCropOffset({ x: 0, y: 0 });
  };

  const handleCropPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDraggingCrop(true);
    cropDragStartRef.current = {
      x: e.clientX,
      y: e.clientY,
      origX: cropOffset.x,
      origY: cropOffset.y,
    };
  };

  const handleCropPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!isDraggingCrop || !cropDragStartRef.current) return;
    const dx = e.clientX - cropDragStartRef.current.x;
    const dy = e.clientY - cropDragStartRef.current.y;
    const next = clampCropOffset(
      cropDragStartRef.current.origX + dx,
      cropDragStartRef.current.origY + dy,
      cropZoom,
      cropImgRef.current
    );
    setCropOffset(next);
  };

  const handleCropPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    setIsDraggingCrop(false);
    cropDragStartRef.current = null;
  };

  const handleUploadCroppedPicture = async () => {
    const img = cropImgRef.current;
    const targetEmail = (email || authEmail || "").trim();
    if (!img || !targetEmail) {
      setErrorMessage("Email is required before uploading a profile picture.");
      return;
    }

    setUploadingPicture(true);
    setErrorMessage("");
    try {
      const exportCanvas = document.createElement("canvas");
      exportCanvas.width = CROP_EXPORT_SIZE;
      exportCanvas.height = CROP_EXPORT_SIZE;
      const ctx = exportCanvas.getContext("2d");
      if (!ctx) throw new Error("Unable to initialize image cropper.");

      const baseScale = Math.max(
        CROP_VIEW_SIZE / img.naturalWidth,
        CROP_VIEW_SIZE / img.naturalHeight
      );
      const scale = baseScale * cropZoom;
      const drawW = img.naturalWidth * scale;
      const drawH = img.naturalHeight * scale;
      const clamped = clampCropOffset(cropOffset.x, cropOffset.y, cropZoom, img);
      const drawX = (CROP_VIEW_SIZE - drawW) / 2 + clamped.x;
      const drawY = (CROP_VIEW_SIZE - drawH) / 2 + clamped.y;
      const ratio = CROP_EXPORT_SIZE / CROP_VIEW_SIZE;

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, CROP_EXPORT_SIZE, CROP_EXPORT_SIZE);
      ctx.drawImage(
        img,
        drawX * ratio,
        drawY * ratio,
        drawW * ratio,
        drawH * ratio
      );

      const blob = await new Promise<Blob | null>((resolve) =>
        exportCanvas.toBlob(resolve, "image/jpeg", 0.92)
      );
      if (!blob) throw new Error("Failed to process cropped image.");

      const croppedFile = new File([blob], "profile-picture.jpg", {
        type: "image/jpeg",
      });

      const formData = new FormData();
      formData.append("file", croppedFile);
      formData.append("email", targetEmail);

      const headers: Record<string, string> = {};
      if (typeof window !== "undefined") {
        const storedToken =
          localStorage.getItem("authToken") || sessionStorage.getItem("authToken");
        if (storedToken) {
          headers["Authorization"] = `Bearer ${storedToken}`;
        }
      }

      const response = await fetch("/services/supabase/alumni_profiles/upload-picture", {
        method: "POST",
        headers,
        body: formData,
        credentials: "include",
      });
      const data = await response.json();
      if (response.ok && data.success && data.data?.profilePictureUrl) {
        setProfilePicture(data.data.profilePictureUrl);
        setShowCropModal(false);
        if (cropImageSrc) {
          URL.revokeObjectURL(cropImageSrc);
        }
        setCropImageSrc(null);
      } else {
        setErrorMessage(data.error || "Failed to upload profile picture.");
      }
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : "Failed to upload profile picture."
      );
    } finally {
      setUploadingPicture(false);
    }
  };

  const isCurrentWorkComplete =
    currentWork.company_name.trim() !== "" &&
    currentWork.job_position.trim() !== "" &&
    currentWork.start_date.trim() !== "";

  const addWorkExperience = () => {
    if (!isCurrentWorkComplete) return;
    setWorkExperiences((prev) => [
      ...prev,
      {
        company_name: currentWork.company_name.trim(),
        job_position: currentWork.job_position.trim(),
        industry_category: currentWork.industry_category?.trim() || undefined,
        start_date: currentWork.start_date.trim(),
        end_date: currentWork.end_date?.trim() || undefined,
        description: currentWork.description?.trim() || undefined,
      },
    ]);
    setCurrentWork({
      company_name: "",
      job_position: "",
      industry_category: "",
      start_date: "",
      end_date: "",
      description: "",
    });
  };

  const removeWorkExperience = (index: number) => {
    setWorkExperiences((prev) => prev.filter((_, i) => i !== index));
  };

  const addSkill = () => {
    const trimmed = skillInput.trim();
    if (!trimmed) return;
    if (trimmed.length > 50) {
      setErrorMessage("Each skill must be 50 characters or fewer.");
      return;
    }
    if (!skills.some((s) => s.toLowerCase() === trimmed.toLowerCase())) {
      setSkills((prev) => [...prev, trimmed]);
    }
    setSkillInput("");
  };

  const removeSkill = (item: string) => {
    setSkills((prev) => prev.filter((s) => s !== item));
  };

  const addCertificate = () => {
    const value =
      selectedCertificate === "Not on the list"
        ? customCertificate.trim()
        : selectedCertificate.trim();
    if (value && !certificates.includes(value)) {
      setCertificates((prev) => [...prev, value]);
      setSelectedCertificate("");
      setCustomCertificate("");
    }
  };

  const removeCertificate = (item: string) => {
    setCertificates((prev) => prev.filter((c) => c !== item));
  };

  const validateRequiredFields = () => {
    if (!username.trim()) return "Username is required.";
    if (!email.trim()) return "Email is required.";
    if (!firstName.trim()) return "First Name is required.";
    if (!lastName.trim()) return "Last Name is required.";
    if (!program.trim()) return "Program is required.";
    if (!graduationYear.trim()) return "Graduation Year is required.";
    if (skills.some((s) => s.length > 50)) {
      return "Each skill must be 50 characters or fewer.";
    }
    if (aboutMe.trim().length > 250) {
      return "About Me must be 250 characters or fewer.";
    }
    if (linkedinUrl.trim() && !sanitizeHttpUrl(linkedinUrl.trim())) {
      return "Please enter a valid Resume Link starting with http:// or https://.";
    }
    return "";
  };

  const notifyApplicant = async (userEmail: string, action: string, details: string) => {
    if (!userEmail) return;
    await Fetch_to("/services/supabase/activity_logs", {
      mode: "insert",
      user: userEmail,
      actions: action,
      details,
    });
  };

  const doSaveDraft = async () => {
    const draft = {
      username,
      email,
      contactNumber,
      firstName,
      middleName,
      lastName,
      dateOfBirth,
      sex,
      profilePicture,
      location,
      program,
      graduationYear,
      academicAwards,
      currentPosition,
      companyName,
      industryCategory,
      workExperiences,
      skills,
      certificates,
      aboutMe,
      linkedinUrl,
      privacySettings,
      created_at: new Date().toISOString(),
    };

    setSavingDraft(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      window.localStorage.setItem("eteeap-alumni-draft", JSON.stringify(draft));
      setSuccessMessage("Draft saved to Drafts.");
      if (email) {
        await notifyApplicant(
          email,
          "Draft Alumni Profile",
          "Your alumni profile draft has been saved and can be completed later."
        );
      }
    } catch {
      setErrorMessage("Unable to save draft. Please try again.");
    } finally {
      setSavingDraft(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateRequiredFields();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      const fullName = computeFullName(firstName, middleName, lastName);
      const payload = {
        username: username.trim(),
        nickname: username.trim(),
        email: email.trim(),
        contact_number: contactNumber.trim() || null,
        first_name: firstName.trim(),
        middle_name: middleName.trim() || null,
        last_name: lastName.trim(),
        full_name: fullName,
        birthday: dateOfBirth || null,
        date_of_birth: dateOfBirth || null,
        sex: sex || null,
        profile_picture: profilePicture || authProfilePicture || undefined,
        location: location.trim() || null,

        programs: program ? [program] : [],
        graduation_year: graduationYear,
        academic_awards: academicAwards.trim() || null,

        current_position: currentPosition.trim() || null,
        company_name: companyName.trim() || null,
        industry_category: industryCategory || null,
        work_experiences: workExperiences,

        skills,
        certificates,
        about_me: aboutMe.trim() || null,
        linkedin_url: linkedinUrl.trim() || null,
        resume_url: linkedinUrl.trim() || null,

        privacy_settings: privacySettings,
        visibility: "public",
      };

      const result = await Fetch_to("/services/supabase/alumni_profiles/submit", payload);

      if (result.success) {
        if (typeof window !== "undefined") {
          window.localStorage.removeItem("eteeap-alumni-draft");
        }
        const wasVerified = isEditMode && verificationStatus === "verified";
        setInfoModalMessage(
          isEditMode
            ? wasVerified
              ? "Your alumni profile has been updated. Since you edited a verified profile, it has been placed in Pending Verification for administrator review."
              : "Your alumni profile has been updated and submitted for verification."
            : "Wait for 3-7 business days for administrator verification and check your notifications for updates."
        );
        setShowSubmissionInfoModal(true);
        setSuccessMessage(
          isEditMode
            ? "Alumni profile updated successfully!"
            : "Alumni profile submitted successfully for verification!"
        );
        if (isEditMode && (verificationStatus === "verified" || verificationStatus === "needs_revision")) {
          setVerificationStatus("pending_verification");
        }
        if (email) {
          await notifyApplicant(
            email,
            isEditMode ? "Alumni Profile Updated" : "Under Review Applicant",
            isEditMode
              ? "Your alumni profile has been updated and queued for verification."
              : "Your alumni profile has been submitted and is now pending verification."
          );
        }
      } else {
        setErrorMessage(
          result.message || "Failed to submit alumni profile. Please try again."
        );
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Unknown error";
      setErrorMessage(message);
    } finally {
      setLoading(false);
    }
  };

  const fieldCls =
    "rounded-xl border border-slate-300 bg-white px-4 py-3 text-sm text-slate-900 placeholder:text-slate-500 ring-1 ring-transparent focus:ring-2 focus:ring-blue-500 focus:outline-hidden w-full transition min-h-11";

  const heroSection = (
    <section className="relative w-full h-72 flex items-center justify-center overflow-hidden bg-primary">
      <div className="absolute inset-0 bg-black/40" />
      <div className="relative z-10 text-center px-6">
        <SectionEyebrow className="text-white/85">Alumni Network</SectionEyebrow>
        <h1 className="text-4xl md:text-5xl font-bold text-white font-display tracking-[-0.025em]">
          {isEditMode ? "Alumni Profile" : "Create Alumni Profile"}
        </h1>
        <p className="text-white/85 mt-4 max-w-prose mx-auto">
          {isEditMode
            ? "Manage your verified alumni profile and per-field privacy settings."
            : "Build your LinkedIn-style alumni profile for the LCCB ETEEAP community."}
        </p>
      </div>
    </section>
  );

  // Loading or redirecting applicant
  if (authLoading || existingProfile === "checking" || (authEmail && authRole === "applicant" && !isAdmin)) {
    return (
      <div>
        {heroSection}
        <div className="max-w-5xl mx-auto px-6 py-20">
          <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-8 md:p-12 space-y-6">
            <Skeleton className="h-6 w-48" />
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
              <Skeleton className="h-12 w-full rounded-xl" />
            </div>
            <Skeleton className="h-28 w-full rounded-xl" />
          </div>
        </div>
      </div>
    );
  }

  if (!authEmail) {
    return (
      <div>
        {heroSection}
        <div className="max-w-5xl mx-auto px-6 py-20">
          <div className="max-w-lg mx-auto bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-12 text-center">
            <div className="w-16 h-16 bg-blue-100 rounded-full flex items-center justify-center mx-auto mb-6">
              <FileText className="w-8 h-8 text-blue-600" aria-hidden="true" />
            </div>
            <h2 className="text-2xl font-bold text-slate-900 mb-3 font-display">Sign In Required</h2>
            <p className="text-slate-600 mb-8 max-w-prose mx-auto">
              Please sign in with your Alumni account to create or update your alumni profile.
            </p>
            <button
              type="button"
              onClick={() => router.push("/auth/signin?next=/alumni/alumniform")}
              className="rounded-xl bg-blue-600 px-6 py-3 min-h-11 text-sm font-semibold text-white hover:bg-blue-700 transition-colors"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>
    );
  }

  const statusMeta = VERIFICATION_STATUS_META[verificationStatus];
  const statusStyle = STATUS_BADGE_STYLES[verificationStatus];
  const StatusIcon = statusStyle.icon;

  return (
    <div>
      {heroSection}
      <div className="max-w-5xl mx-auto px-6 py-16 space-y-6">
        {/* Verification Status Banner */}
        {isEditMode && (
          <div className={`rounded-2xl border p-5 md:p-6 ${statusStyle.container}`}>
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <StatusIcon className="w-5 h-5 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold">Verification Status:</span>
                    <span
                      className={`inline-flex items-center px-3 py-0.5 rounded-full text-xs font-semibold border ${statusStyle.badge}`}
                    >
                      {statusMeta.label}
                    </span>
                  </div>
                  <p className="text-sm mt-1 opacity-90">{statusMeta.description}</p>
                </div>
              </div>
              {verificationStatus === "verified" && (
                <p className="text-xs font-medium opacity-80 sm:text-right max-w-xs">
                  Note: Updating your profile will reset status to Pending Verification for admin re-approval.
                </p>
              )}
            </div>
            {adminRemarks && (
              <div className="mt-4 pt-3 border-t border-current/15 text-sm">
                <p className="font-semibold text-xs uppercase tracking-wider mb-1">
                  Administrator Remarks
                </p>
                <p className="leading-relaxed">{adminRemarks}</p>
              </div>
            )}
          </div>
        )}

        <div className="bg-white rounded-2xl shadow-sm ring-1 ring-slate-200/40 p-5 sm:p-8 md:p-12">
          {successMessage && (
            <div
              role="status"
              className="mb-6 p-4 bg-green-100 border border-green-400 text-green-900 rounded-xl text-sm font-medium"
            >
              {successMessage}
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="mb-6 p-4 bg-red-100 border border-red-400 text-red-900 rounded-xl text-sm font-medium"
            >
              {errorMessage}
            </div>
          )}

          <form className="space-y-12" onSubmit={handleSubmit}>
            {/* Section 1: Personal Information */}
            <Reveal>
              <div>
                <SectionEyebrow>Section 1</SectionEyebrow>
                <SectionHeading level="h2" className="mb-1">
                  Personal Information
                </SectionHeading>
                <p className="text-sm text-slate-600 mb-6">
                  Use the Public / Private toggles on each field to control what appears on your public alumni profile.
                </p>

                {/* Profile Picture Upload */}
                <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="text-xs font-semibold text-slate-700">Profile Picture</span>
                    <PrivacyToggle
                      field="profile_picture"
                      value={privacySettings.profile_picture ?? "public"}
                      onChange={handlePrivacyChange}
                      label="Profile Picture"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row items-center gap-4">
                    {profilePicture ? (
                      <Image
                        src={profilePicture}
                        alt="Profile preview"
                        width={72}
                        height={72}
                        className="w-18 h-18 rounded-full object-cover ring-2 ring-white shadow-sm"
                        unoptimized
                      />
                    ) : (
                      <div className="w-18 h-18 rounded-full bg-primary text-white flex items-center justify-center font-bold text-xl">
                        {(firstName[0] || email[0] || "A").toUpperCase()}
                      </div>
                    )}
                    <div className="flex flex-col gap-1.5">
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePictureSelect}
                        className="hidden"
                      />
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        disabled={uploadingPicture}
                        className="inline-flex items-center gap-2 min-h-10 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-100 transition-colors disabled:opacity-50 w-fit"
                      >
                        <Upload className="w-4 h-4" aria-hidden="true" />
                        <span>{uploadingPicture ? "Uploading..." : "Upload Photo"}</span>
                      </button>
                      <p className="text-xs text-slate-500">JPG, PNG, or WebP (max 5MB).</p>
                      <p className="text-xs text-slate-600 bg-white border border-slate-200 rounded-lg px-3 py-2 mt-1 max-w-prose">
                        <span className="font-semibold text-slate-800">Note:</span> Please upload a formal profile picture with a plain white background. Ensure that your face is clearly visible and that you are wearing appropriate formal attire.
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <FieldLabel
                      htmlFor="alumni-username"
                      label="Username"
                      required
                      privacyField="username"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-username"
                      name="username"
                      placeholder="e.g. jdelacruz"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className={fieldCls}
                      required
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-email"
                      label="Email"
                      required
                      privacyField="email"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-email"
                      name="email"
                      type="email"
                      autoComplete="email"
                      placeholder="Email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={fieldCls}
                      required
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-firstName"
                      label="First Name"
                      required
                      privacyField="first_name"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-firstName"
                      name="firstName"
                      autoComplete="given-name"
                      placeholder="First Name"
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                      className={fieldCls}
                      required
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-middleName"
                      label="Middle Name (Optional)"
                      privacyField="middle_name"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-middleName"
                      name="middleName"
                      autoComplete="additional-name"
                      placeholder="Middle Name"
                      value={middleName}
                      onChange={(e) => setMiddleName(e.target.value)}
                      className={fieldCls}
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-lastName"
                      label="Last Name"
                      required
                      privacyField="last_name"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-lastName"
                      name="lastName"
                      autoComplete="family-name"
                      placeholder="Last Name"
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                      className={fieldCls}
                      required
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-contactNumber"
                      label="Contact Number"
                      privacyField="contact_number"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-contactNumber"
                      name="contactNumber"
                      type="tel"
                      autoComplete="tel"
                      placeholder="+63 9XX XXX XXXX"
                      value={contactNumber}
                      onChange={(e) => setContactNumber(e.target.value)}
                      className={fieldCls}
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-dob"
                      label="Date of Birth"
                      privacyField="date_of_birth"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-dob"
                      type="date"
                      name="dateOfBirth"
                      autoComplete="bday"
                      value={dateOfBirth}
                      onChange={(e) => setDateOfBirth(e.target.value)}
                      className={`${fieldCls} tabular-nums`}
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-sex"
                      label="Sex"
                      privacyField="sex"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <select
                      id="alumni-sex"
                      name="sex"
                      value={sex}
                      onChange={(e) => setSex(e.target.value)}
                      className={fieldCls}
                    >
                      <option value="">Select Sex</option>
                      {SEX_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="md:col-span-2">
                    <FieldLabel
                      htmlFor="alumni-location"
                      label="Location"
                      privacyField="location"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-location"
                      name="location"
                      placeholder="City, Province / Country (e.g. Bacolod City, Philippines)"
                      value={location}
                      onChange={(e) => setLocation(e.target.value)}
                      className={fieldCls}
                    />
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Section 2: Academic Information */}
            <Reveal delay={0.05}>
              <div className="pt-4 border-t border-slate-200">
                <SectionEyebrow>Section 2</SectionEyebrow>
                <SectionHeading level="h2" className="mb-6">
                  Academic Information
                </SectionHeading>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <div className="flex items-center justify-between gap-2 mb-1.5">
                      <span className="text-xs font-semibold text-slate-700">
                        Program <span className="text-red-600">*</span>
                      </span>
                      <PrivacyToggle
                        field="programs"
                        value={privacySettings.programs ?? "public"}
                        onChange={handlePrivacyChange}
                        label="Program"
                      />
                    </div>
                    <Combobox
                      label="Program"
                      name="program"
                      required
                      options={[...supportedPrograms]}
                      value={program}
                      onChange={setProgram}
                      placeholder="Select ETEEAP Program"
                      emptyOptionLabel="Clear selection"
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-gradYear"
                      label="Graduation Year"
                      required
                      privacyField="graduation_year"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <select
                      id="alumni-gradYear"
                      name="graduationYear"
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                      className={`${fieldCls} tabular-nums`}
                      required
                    >
                      <option value="">Select Graduation Year</option>
                      {GRADUATION_YEAR_OPTIONS.map((yr) => (
                        <option key={yr} value={yr}>
                          {yr}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-awards"
                      label="Academic Achievements / Awards (Optional)"
                      privacyField="academic_awards"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-awards"
                      name="academicAwards"
                      placeholder="e.g. Cum Laude, Best Capstone"
                      value={academicAwards}
                      onChange={(e) => setAcademicAwards(e.target.value)}
                      className={fieldCls}
                    />
                  </div>
                </div>
              </div>
            </Reveal>

            {/* Section 3: Employment Information */}
            <Reveal delay={0.1}>
              <div className="pt-4 border-t border-slate-200">
                <SectionEyebrow>Section 3</SectionEyebrow>
                <SectionHeading level="h2" className="mb-6">
                  Employment Information
                </SectionHeading>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                  <div>
                    <FieldLabel
                      htmlFor="alumni-currentPosition"
                      label="Current Position"
                      privacyField="current_position"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-currentPosition"
                      name="currentPosition"
                      autoComplete="organization-title"
                      placeholder="e.g. Senior HR Specialist"
                      value={currentPosition}
                      onChange={(e) => setCurrentPosition(e.target.value)}
                      className={fieldCls}
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-currentCompany"
                      label="Company Name"
                      privacyField="company_name"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <input
                      id="alumni-currentCompany"
                      name="companyName"
                      autoComplete="organization"
                      placeholder="e.g. Acme Corp"
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className={fieldCls}
                    />
                  </div>

                  <div>
                    <FieldLabel
                      htmlFor="alumni-industry"
                      label="Industry Category"
                      privacyField="industry_category"
                      privacySettings={privacySettings}
                      onPrivacyChange={handlePrivacyChange}
                    />
                    <select
                      id="alumni-industry"
                      name="industryCategory"
                      value={industryCategory}
                      onChange={(e) => setIndustryCategory(e.target.value)}
                      className={fieldCls}
                    >
                      <option value="">Select Industry</option>
                      {INDUSTRY_OPTIONS.map((ind) => (
                        <option key={ind} value={ind}>
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Employment History */}
                <div className="p-5 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h3 className="text-sm font-bold text-slate-900">
                      Employment History (Multiple Records)
                    </h3>
                    <PrivacyToggle
                      field="work_experiences"
                      value={privacySettings.work_experiences ?? "public"}
                      onChange={handlePrivacyChange}
                      label="Employment History"
                    />
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <label htmlFor="work-company" className="block text-xs font-semibold text-slate-700 mb-1">
                        Company Name
                      </label>
                      <input
                        id="work-company"
                        placeholder="Company Name"
                        value={currentWork.company_name}
                        onChange={(e) =>
                          setCurrentWork({ ...currentWork, company_name: e.target.value })
                        }
                        className={fieldCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="work-position" className="block text-xs font-semibold text-slate-700 mb-1">
                        Job Position
                      </label>
                      <input
                        id="work-position"
                        placeholder="Job Position"
                        value={currentWork.job_position}
                        onChange={(e) =>
                          setCurrentWork({ ...currentWork, job_position: e.target.value })
                        }
                        className={fieldCls}
                      />
                    </div>
                    <div>
                      <label htmlFor="work-industry" className="block text-xs font-semibold text-slate-700 mb-1">
                        Industry Category
                      </label>
                      <select
                        id="work-industry"
                        value={currentWork.industry_category || ""}
                        onChange={(e) =>
                          setCurrentWork({ ...currentWork, industry_category: e.target.value })
                        }
                        className={fieldCls}
                      >
                        <option value="">Select Industry (Optional)</option>
                        {INDUSTRY_OPTIONS.map((ind) => (
                          <option key={ind} value={ind}>
                            {ind}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="work-start" className="block text-xs font-semibold text-slate-700 mb-1">
                          Start Date
                        </label>
                        <input
                          id="work-start"
                          type="month"
                          value={currentWork.start_date}
                          onChange={(e) =>
                            setCurrentWork({ ...currentWork, start_date: e.target.value })
                          }
                          className={`${fieldCls} tabular-nums`}
                        />
                      </div>
                      <div>
                        <label htmlFor="work-end" className="block text-xs font-semibold text-slate-700 mb-1">
                          End Date (Optional)
                        </label>
                        <input
                          id="work-end"
                          type="month"
                          value={currentWork.end_date || ""}
                          onChange={(e) =>
                            setCurrentWork({ ...currentWork, end_date: e.target.value })
                          }
                          className={`${fieldCls} tabular-nums`}
                        />
                      </div>
                    </div>
                    <div className="md:col-span-2">
                      <label htmlFor="work-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                        Description (Optional)
                      </label>
                      <textarea
                        id="work-desc"
                        rows={2}
                        placeholder="Brief summary of responsibilities or achievements..."
                        value={currentWork.description || ""}
                        onChange={(e) =>
                          setCurrentWork({ ...currentWork, description: e.target.value })
                        }
                        className={fieldCls}
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={addWorkExperience}
                    disabled={!isCurrentWorkComplete}
                    className="inline-flex items-center gap-2 min-h-11 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 transition-colors disabled:opacity-50"
                  >
                    <Plus className="w-4 h-4" aria-hidden="true" />
                    <span>Add Employment Record</span>
                  </button>

                  {workExperiences.length > 0 && (
                    <div className="mt-5 space-y-3">
                      {workExperiences.map((work, index) => (
                        <div
                          key={`${work.company_name}-${work.start_date}-${index}`}
                          className="bg-white p-4 rounded-xl border border-slate-200 flex justify-between items-start gap-3"
                        >
                          <div className="space-y-1">
                            <p className="font-semibold text-slate-900">{work.job_position}</p>
                            <p className="text-sm text-slate-700">
                              {work.company_name}
                              {work.industry_category ? ` · ${work.industry_category}` : ""}
                            </p>
                            <p className="text-xs text-slate-500 tabular-nums">
                              {work.start_date} – {work.end_date || "Present"}
                            </p>
                            {work.description && (
                              <p className="text-xs text-slate-600 pt-1 leading-relaxed">
                                {work.description}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => removeWorkExperience(index)}
                            aria-label={`Remove ${work.job_position} at ${work.company_name}`}
                            className="min-h-10 px-3 rounded-lg text-sm font-semibold text-red-700 hover:bg-red-50 transition-colors inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                            <span>Remove</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </Reveal>

            {/* Section 4: Professional Information */}
            <Reveal delay={0.15}>
              <div className="pt-4 border-t border-slate-200 space-y-6">
                <div>
                  <SectionEyebrow>Section 4</SectionEyebrow>
                  <SectionHeading level="h2">Professional Information</SectionHeading>
                </div>

                {/* Multiple Skills */}
                <div>
                  <FieldLabel
                    htmlFor="alumni-skillInput"
                    label="Skills (Multiple)"
                    privacyField="skills"
                    privacySettings={privacySettings}
                    onPrivacyChange={handlePrivacyChange}
                  />
                  <div className="flex flex-col sm:flex-row gap-2 mb-1.5">
                    <input
                      id="alumni-skillInput"
                      placeholder="Type a skill (e.g. Project Management, Data Analysis)"
                      maxLength={50}
                      value={skillInput}
                      onChange={(e) => setSkillInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          addSkill();
                        }
                      }}
                      className={fieldCls}
                    />
                    <button
                      type="button"
                      onClick={addSkill}
                      className="min-h-11 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shrink-0"
                    >
                      Add Skill
                    </button>
                  </div>
                  <div className="flex items-center justify-between text-xs text-slate-500 mb-3">
                    <span>Maximum 50 characters per skill.</span>
                    <span className="tabular-nums">{skillInput.length}/50</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <AnimatePresence>
                      {skills.map((item) => (
                        <motion.span
                          key={item}
                          initial={reduced ? undefined : { opacity: 0, scale: 0.9 }}
                          animate={reduced ? undefined : { opacity: 1, scale: 1 }}
                          exit={reduced ? undefined : { opacity: 0, scale: 0.9 }}
                          className="bg-slate-100 text-slate-800 pl-3 pr-1.5 py-1.5 rounded-full flex items-center gap-1.5 text-sm font-medium border border-slate-200"
                        >
                          {item}
                          <button
                            type="button"
                            onClick={() => removeSkill(item)}
                            aria-label={`Remove skill ${item}`}
                            className="w-6 h-6 rounded-full inline-flex items-center justify-center text-slate-600 hover:bg-slate-200 transition-colors"
                          >
                            ×
                          </button>
                        </motion.span>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>

                {/* Certifications / Trainings (Optional) */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className="text-xs font-semibold text-slate-700">
                      Certifications &amp; Trainings (Optional)
                    </span>
                    <PrivacyToggle
                      field="certificates"
                      value={privacySettings.certificates ?? "public"}
                      onChange={handlePrivacyChange}
                      label="Certifications & Trainings"
                    />
                  </div>
                  <div className="flex flex-col sm:flex-row gap-2 mb-3">
                    <div className="flex-1">
                      <Combobox
                        label="Select Certification or Training"
                        options={CERTIFICATE_OPTIONS}
                        value={selectedCertificate}
                        onChange={setSelectedCertificate}
                        placeholder="Select Certification / Training"
                        emptyOptionLabel="Clear selection"
                      />
                    </div>
                    {selectedCertificate === "Not on the list" && (
                      <input
                        placeholder="Enter certificate or training name"
                        value={customCertificate}
                        onChange={(e) => setCustomCertificate(e.target.value)}
                        className={`${fieldCls} sm:max-w-xs`}
                      />
                    )}
                    <button
                      type="button"
                      onClick={addCertificate}
                      className="min-h-11 rounded-xl bg-blue-600 px-5 py-3 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shrink-0"
                    >
                      Add
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <AnimatePresence>
                      {certificates.map((item) => (
                        <motion.span
                          key={item}
                          initial={reduced ? undefined : { opacity: 0, scale: 0.9 }}
                          animate={reduced ? undefined : { opacity: 1, scale: 1 }}
                          exit={reduced ? undefined : { opacity: 0, scale: 0.9 }}
                          className="bg-blue-100 text-blue-900 pl-3 pr-1.5 py-1.5 rounded-full flex items-center gap-1.5 text-sm font-medium"
                        >
                          {item}
                          <button
                            type="button"
                            onClick={() => removeCertificate(item)}
                            aria-label={`Remove ${item}`}
                            className="w-6 h-6 rounded-full inline-flex items-center justify-center text-blue-900 hover:bg-blue-200 transition-colors"
                          >
                            ×
                          </button>
                        </motion.span>
                      ))}
                    </AnimatePresence>
                  </div>
                </div>

                {/* About Me (Optional) */}
                <div>
                  <FieldLabel
                    htmlFor="alumni-aboutMe"
                    label="About Me (Optional)"
                    privacyField="about_me"
                    privacySettings={privacySettings}
                    onPrivacyChange={handlePrivacyChange}
                  />
                  <textarea
                    id="alumni-aboutMe"
                    name="aboutMe"
                    rows={4}
                    maxLength={250}
                    placeholder="Share a short bio, career highlights, or how LCCB ETEEAP impacted your journey..."
                    value={aboutMe}
                    onChange={(e) => setAboutMe(e.target.value)}
                    className={`${fieldCls} leading-relaxed`}
                  />
                  <div className="flex items-center justify-between text-xs text-slate-500 mt-1.5">
                    <span>Maximum 250 characters.</span>
                    <span className="tabular-nums">{aboutMe.length}/250</span>
                  </div>
                </div>

                {/* Resume Link (Optional) */}
                <div>
                  <FieldLabel
                    htmlFor="alumni-linkedin"
                    label="Resume Link (Optional)"
                    privacyField="linkedin_url"
                    privacySettings={privacySettings}
                    onPrivacyChange={handlePrivacyChange}
                  />
                  <input
                    id="alumni-linkedin"
                    name="linkedinUrl"
                    type="url"
                    placeholder="https://drive.google.com/... or link to your resume"
                    value={linkedinUrl}
                    onChange={(e) => setLinkedinUrl(e.target.value)}
                    className={fieldCls}
                  />
                </div>
              </div>
            </Reveal>

            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between pt-4 border-t border-slate-200">
              <button
                type="button"
                onClick={() => router.back()}
                className="w-full md:w-40 min-h-11 border border-slate-300 bg-white text-slate-900 py-3 rounded-xl font-semibold transition hover:bg-slate-50"
              >
                Back
              </button>
              <button
                type="button"
                onClick={() => setShowDraftConfirm(true)}
                disabled={savingDraft}
                className="w-full md:w-40 min-h-11 bg-slate-900 text-white py-3 rounded-xl font-semibold transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-500"
              >
                {savingDraft ? "Saving Draft..." : "Save Draft"}
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-full md:w-48 min-h-11 bg-blue-700 text-white py-3 rounded-xl font-semibold transition hover:bg-blue-800 disabled:cursor-not-allowed disabled:bg-gray-400"
              >
                {loading ? "Saving..." : isEditMode ? "Save Profile Changes" : "Submit Profile"}
              </button>
            </div>
          </form>
        </div>

        <Modal
          open={showCropModal}
          onClose={handleCancelCrop}
          dismissible={!uploadingPicture}
          size="md"
          labelledBy="alumni-crop-title"
        >
          <div className="p-6">
            <div className="flex items-center justify-between gap-3 mb-4">
              <h3 id="alumni-crop-title" className="text-lg font-semibold text-slate-900">
                Adjust Profile Picture
              </h3>
              <button
                type="button"
                onClick={handleCancelCrop}
                disabled={uploadingPicture}
                aria-label="Cancel (X)"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <p className="text-xs text-slate-600 mb-4">
              Drag the image to reposition and use the slider to zoom in or out.
            </p>

            <div className="flex justify-center mb-4">
              <canvas
                ref={cropCanvasRef}
                width={CROP_VIEW_SIZE}
                height={CROP_VIEW_SIZE}
                onPointerDown={handleCropPointerDown}
                onPointerMove={handleCropPointerMove}
                onPointerUp={handleCropPointerUp}
                onPointerCancel={handleCropPointerUp}
                className="w-[280px] h-[280px] rounded-xl border border-slate-300 bg-white touch-none cursor-grab active:cursor-grabbing shadow-inner"
              />
            </div>

            <div className="flex items-center gap-3 mb-6">
              <ZoomOut className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
              <label htmlFor="crop-zoom-slider" className="sr-only">
                Zoom
              </label>
              <input
                id="crop-zoom-slider"
                type="range"
                min={1}
                max={3}
                step={0.05}
                value={cropZoom}
                onChange={(e) => {
                  const nextZoom = Number(e.target.value);
                  setCropZoom(nextZoom);
                  setCropOffset((prev) =>
                    clampCropOffset(prev.x, prev.y, nextZoom, cropImgRef.current)
                  );
                }}
                className="w-full accent-blue-600"
              />
              <ZoomIn className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelCrop}
                disabled={uploadingPicture}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel (X)
              </button>
              <button
                type="button"
                onClick={handleUploadCroppedPicture}
                disabled={uploadingPicture}
                className="min-h-11 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50"
              >
                {uploadingPicture ? "Uploading..." : "Upload Picture"}
              </button>
            </div>
          </div>
        </Modal>

        <Modal
          open={showDraftConfirm}
          onClose={() => setShowDraftConfirm(false)}
          size="sm"
          labelledBy="alumni-draft-title"
        >
          <div className="p-6">
            <h3 id="alumni-draft-title" className="text-xl font-semibold text-slate-900">
              Save Draft
            </h3>
            <p className="mt-3 text-sm text-slate-600 max-w-prose">
              Are you sure you want to save this form as a draft? You can complete it later.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setShowDraftConfirm(false)}
                className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  setShowDraftConfirm(false);
                  await doSaveDraft();
                }}
                className="min-h-11 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                Save Draft
              </button>
            </div>
          </div>
        </Modal>

        <Modal
          open={showSubmissionInfoModal}
          onClose={() => {
            setShowSubmissionInfoModal(false);
            router.push("/alumni");
          }}
          size="md"
          labelledBy="alumni-submitted-title"
        >
          <div className="p-6">
            <h3 id="alumni-submitted-title" className="text-xl font-semibold text-slate-900">
              Profile Saved
            </h3>
            <p className="mt-3 text-sm text-slate-600 max-w-prose">{infoModalMessage}</p>
            <div className="mt-6 flex justify-end">
              <button
                type="button"
                onClick={() => {
                  setShowSubmissionInfoModal(false);
                  router.push("/alumni");
                }}
                className="min-h-11 rounded-xl bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800"
              >
                OK
              </button>
            </div>
          </div>
        </Modal>
      </div>
    </div>
  );
}
