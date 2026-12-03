"use client";

import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { useEffect, useState, type ChangeEvent } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import Fetch_to from "@/utilities/Fetch_to";
import Fetch_toFile from "@/utilities/Fetch_toFile";
import api_link from "@/config/api_link.json";
import { useAuth } from "@/context/AuthContext";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Reveal from "@/components/shared/Reveal";
import Modal from "@/components/shared/Modal";
import Skeleton from "@/components/shared/Skeleton";

type MyprofileProps = {
  modal?: boolean;
  onClose?: () => void;
};

function ProfileBody({ modal: isModal, onClose }: { modal?: boolean; onClose?: () => void } = {}) {
  const reduced = useReducedMotion();
  const router = useRouter();
  const {
    email,
    fullName: authFullName,
    phone: authPhone,
    civil_status: authCivilStatus,
    profilePicture: authProfilePicture,
    role,
    isLoggedIn,
    loading: authLoading,
    refreshAuth,
    logout,
  } = useAuth();
  const [preview, setPreview] = useState<string>("");
  const [isEditing, setIsEditing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingPicture, setIsUploadingPicture] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [showSignOutConfirm, setShowSignOutConfirm] = useState(false);

  // Editable fields
  const [fullName, setFullName] = useState(authFullName || "");
  const [phone, setPhone] = useState(authPhone || "");
  const [civilStatus, setCivilStatus] = useState(authCivilStatus || "");

  // Registration fields (read-only when present on auth record)
  const [sex, setSex] = useState("");
  const [industry, setIndustry] = useState("");
  const [companyName, setCompanyName] = useState("");

  useEffect(() => {
    if (!authLoading && !isLoggedIn) {
      router.replace("/auth/signin?next=/myprofile");
      return;
    }
    if (!authLoading && isLoggedIn && role === "alumni") {
      router.replace("/alumni/alumniform");
    }
  }, [authLoading, isLoggedIn, role, router]);

  useEffect(() => {
    if (authLoading || !isLoggedIn || role === "alumni") return;
    let active = true;
    (async () => {
      try {
        let res = await Fetch_to(api_link.jwt.verify);
        if (!res.success && typeof window !== "undefined") {
          const token = localStorage.getItem("authToken") || sessionStorage.getItem("authToken");
          if (token) {
            res = await Fetch_to(api_link.jwt.verify, {}, { Authorization: `Bearer ${token}` });
          }
        }
        const userRecord = res.success ? res.data?.message?.final_data?.data?.[0] : null;
        if (active && userRecord) {
          setSex(typeof userRecord.sex === "string" ? userRecord.sex : "");
          setIndustry(typeof userRecord.industry === "string" ? userRecord.industry : "");
          setCompanyName(typeof userRecord.company_name === "string" ? userRecord.company_name : "");
        }
      } catch {
        // Non-critical optional registration fields
      }
    })();
    return () => {
      active = false;
    };
  }, [authLoading, isLoggedIn, role]);

  useEffect(() => {
    if (!authLoading && !preview) {
      if (authProfilePicture) {
        setPreview(authProfilePicture);
      }
    }
  }, [authProfilePicture, authLoading, preview]);

  useEffect(() => {
    if (!authLoading) {
      setFullName(authFullName || "");
    }
  }, [authFullName, authLoading]);

  useEffect(() => {
    if (!authLoading) {
      setPhone(authPhone || "");
    }
  }, [authPhone, authLoading]);

  useEffect(() => {
    if (!authLoading) {
      setCivilStatus(authCivilStatus || "");
    }
  }, [authCivilStatus, authLoading]);

  const handleProfilePictureChange = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file || !email) return;

    const temporaryUrl = URL.createObjectURL(file);
    setPreview(temporaryUrl);
    setIsUploadingPicture(true);
    setErrorMessage("");

    try {
      const result = await Fetch_toFile(
        "/services/supabase/auth/upload-profile-picture",
        { file, fields: { email } }
      );

      if (result.success) {
        const newPictureUrl =
          result.data?.data?.profilePictureUrl ??
          result.data?.profilePictureUrl;
        if (newPictureUrl) {
          setPreview(newPictureUrl);
        }
        setSuccessMessage("Profile picture updated successfully!");
        await refreshAuth();
        setTimeout(() => setSuccessMessage(""), 3000);
      } else {
        setErrorMessage(result.message || "Failed to upload profile picture");
        setPreview(authProfilePicture || "");
      }
    } catch (err) {
      console.error("Upload error:", err);
      setErrorMessage("Failed to upload profile picture");
      setPreview(authProfilePicture || "");
    } finally {
      setIsUploadingPicture(false);
      URL.revokeObjectURL(temporaryUrl);
    }
  };

  const handleSaveProfile = async () => {
    if (!email) {
      setErrorMessage("Email not found. Please log in again.");
      return;
    }

    if (phone.trim() && !/^[0-9]{11}$/.test(phone.trim())) {
      setPhoneError("Phone number must be exactly 11 digits.");
      setIsSaving(false);
      return;
    }

    const prevSnapshot = { fullName: authFullName || "", phone: authPhone || "", civilStatus: authCivilStatus || "" };
    setIsSaving(true);
    setErrorMessage("");
    setIsEditing(false);
    setSuccessMessage("Saving profile changes...");

    try {
      const result = await Fetch_to("/services/supabase/auth/update-profile", {
        email,
        fullName,
        phone,
        civil_status: civilStatus,
      });

      if (result.success) {
        setSuccessMessage("Profile updated successfully!");
        await refreshAuth();
        setTimeout(() => setSuccessMessage(""), 3000);
      } else {
        setFullName(prevSnapshot.fullName);
        setPhone(prevSnapshot.phone);
        setCivilStatus(prevSnapshot.civilStatus);
        setSuccessMessage("");
        setIsEditing(true);
        setErrorMessage(result.message || "Failed to update profile");
      }
    } catch (err) {
      console.error("Update error:", err);
      setFullName(prevSnapshot.fullName);
      setPhone(prevSnapshot.phone);
      setCivilStatus(prevSnapshot.civilStatus);
      setSuccessMessage("");
      setIsEditing(true);
      setErrorMessage("Failed to update profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSignOutClick = () => {
    setShowSignOutConfirm(true);
  };

  const handleSignOut = async () => {
    try {
      await logout();
      router.push("/auth/signin");
    } catch (err) {
      console.error("Sign out error:", err);
      setErrorMessage("Failed to sign out");
    }
  };

  const handleCancelSignOut = () => {
    setShowSignOutConfirm(false);
  };

  if (authLoading || !isLoggedIn || (isLoggedIn && role === "alumni")) {
    return (
      <div className={`mx-auto max-w-4xl rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-200 md:p-8 space-y-6 ${isModal ? "" : "mt-8 sm:mt-24 mb-12"}`}>
        <div className="flex items-center gap-6">
          <Skeleton className="h-24 w-24 rounded-3xl shrink-0" />
          <div className="space-y-3 flex-1">
            <Skeleton className="h-4 w-24" />
            <Skeleton className="h-7 w-48" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
          <Skeleton className="h-16 rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <Reveal>
    <div className={`mx-auto max-w-4xl rounded-3xl bg-white p-6 md:p-8 ${isModal ? "" : "mt-8 sm:mt-24 mb-12 shadow-sm ring-1 ring-slate-200"}`}>
      {successMessage && (
        <div role="status" className="mb-4 rounded-xl bg-green-50 p-4 text-sm font-medium text-green-800 ring-1 ring-green-200">
          {successMessage}
        </div>
      )}

      {errorMessage && (
        <div role="alert" className="mb-4 rounded-xl bg-red-50 p-4 text-sm font-medium text-red-800 ring-1 ring-red-200">
          {errorMessage}
        </div>
      )}

      <div className="flex flex-col gap-6 md:flex-row md:items-start md:gap-8">
        <motion.section whileHover={reduced ? undefined : { scale: 1.03 }} className={`shrink-0 ${isModal ? "flex items-center gap-4" : ""}`}>
          <label className={`group relative cursor-pointer ${isModal ? "" : "mb-4 block"}`}>
            <div className={`relative overflow-hidden rounded-3xl border-4 border-white bg-slate-200 shadow-lg ${isModal ? "h-16 w-16" : "h-36 w-36"}`}>
              {preview ? (
                <Image
                  key={`modal-profile-${preview}`}
                  src={preview}
                  alt="Profile picture"
                  width={isModal ? 64 : 300}
                  height={isModal ? 64 : 300}
                  className="h-full w-full object-cover"
                  unoptimized
                />
              ) : (
                <div className="h-full w-full bg-slate-200" />
              )}
              <div className="absolute inset-0 flex items-center justify-center bg-black/25 sm:bg-black/0 sm:group-hover:bg-black/30 sm:group-focus-within:bg-black/30 transition-colors rounded-3xl">
                <svg aria-hidden="true" className={`text-white ${isModal ? "h-5 w-5" : "h-8 w-8"} opacity-85 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" /></svg>
              </div>
            </div>
            <input
              type="file"
              accept="image/*"
              aria-label="Upload new profile picture"
              onChange={handleProfilePictureChange}
              disabled={isUploadingPicture}
              className="sr-only"
            />
            {!isModal && (
              <p className="mt-2 text-center text-sm font-medium text-slate-700">
                {isUploadingPicture ? "Uploading..." : "Change Profile Picture"}
              </p>
            )}
          </label>
        </motion.section>

        <section className="min-w-0 flex-1">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <SectionEyebrow>Profile</SectionEyebrow>
              <h1 className="text-2xl font-bold text-slate-900">Account Details</h1>
              <p className="mt-1 text-sm text-slate-600">
                {isEditing ? "Edit your profile information" : "View your profile information"}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (isEditing) {
                    handleSaveProfile();
                  } else {
                    setIsEditing(true);
                  }
                }}
                disabled={isSaving}
                className="min-h-11 rounded-xl bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:bg-slate-400 transition-colors"
              >
                {isSaving ? "Saving..." : isEditing ? "Save Changes" : "Edit Profile"}
              </button>
              <button
                type="button"
                onClick={handleSignOutClick}
                className="min-h-11 rounded-xl border border-red-300 px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50 transition-colors"
              >
                Sign Out
              </button>
              {isModal && onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close profile"
                  className="icon-hit-target flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" /></svg>
                </button>
              )}
            </div>
          </div>

          <Modal open={showSignOutConfirm} onClose={handleCancelSignOut} size="sm" labelledBy="profile-signout-title">
            <div className="p-6">
              <h2 id="profile-signout-title" className="text-lg font-semibold text-slate-900">Confirm Sign Out</h2>
              <p className="mt-3 text-sm text-slate-600 max-w-prose">Are you sure you want to sign out?</p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={handleCancelSignOut}
                  className="min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    setShowSignOutConfirm(false);
                    await handleSignOut();
                  }}
                  className="min-h-11 rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700"
                >
                  Yes, Sign Out
                </button>
              </div>
            </div>
          </Modal>

          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className={isEditing ? "rounded-2xl border-2 border-blue-300 bg-blue-50 p-4" : "rounded-2xl bg-slate-50 p-4"}>
              <label htmlFor="profile-fullName" className="block text-xs uppercase tracking-wide text-slate-600 font-semibold">Full Name</label>
              <AnimatePresence mode="wait">
                {isEditing ? (
                  <motion.div key="edit" initial={reduced ? undefined : { opacity: 0, height: 0 }} animate={reduced ? undefined : { opacity: 1, height: "auto" }} exit={reduced ? undefined : { opacity: 0, height: 0 }}>
                    <input
                      id="profile-fullName"
                      type="text"
                      autoComplete="name"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="mt-1.5 w-full min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
                    />
                  </motion.div>
                ) : (
                  <motion.div key="view" initial={reduced ? undefined : { opacity: 0 }} animate={reduced ? undefined : { opacity: 1 }}>
                    <p className="mt-1 text-sm font-medium text-slate-900">{fullName || "Not set"}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="rounded-2xl bg-slate-50 p-4">
              <p className="text-xs uppercase tracking-wide text-slate-600 font-semibold">Email</p>
              <p className="mt-1 text-sm font-medium text-slate-900 break-all">{email || "Not set"}</p>
            </div>

            <div className={isEditing ? "rounded-2xl border-2 border-blue-300 bg-blue-50 p-4" : "rounded-2xl bg-slate-50 p-4"}>
              <label htmlFor="profile-phone" className="block text-xs uppercase tracking-wide text-slate-600 font-semibold">Phone Number</label>
              <AnimatePresence mode="wait">
                {isEditing ? (
                  <motion.div key="edit" initial={reduced ? undefined : { opacity: 0, height: 0 }} animate={reduced ? undefined : { opacity: 1, height: "auto" }} exit={reduced ? undefined : { opacity: 0, height: 0 }}>
                    <input
                      id="profile-phone"
                      type="tel"
                      autoComplete="tel"
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => {
                        const digits = e.target.value.replace(/\D/g, "");
                        if (digits.length <= 11) {
                          setPhone(digits);
                          setPhoneError("");
                        }
                      }}
                      className="mt-1.5 w-full min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 tabular-nums focus:border-blue-500 focus:outline-none"
                      placeholder="09123456789"
                    />
                    {phoneError && (
                      <p role="alert" className="text-red-600 text-xs font-medium mt-1">{phoneError}</p>
                    )}
                  </motion.div>
                ) : (
                  <motion.div key="view" initial={reduced ? undefined : { opacity: 0 }} animate={reduced ? undefined : { opacity: 1 }}>
                    <p className="mt-1 text-sm font-medium text-slate-900 tabular-nums">{phone || "Not set"}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className={isEditing ? "rounded-2xl border-2 border-blue-300 bg-blue-50 p-4" : "rounded-2xl bg-slate-50 p-4"}>
              <label htmlFor="profile-civilStatus" className="block text-xs uppercase tracking-wide text-slate-600 font-semibold">Civil Status</label>
              <AnimatePresence mode="wait">
                {isEditing ? (
                  <motion.div key="edit" initial={reduced ? undefined : { opacity: 0, height: 0 }} animate={reduced ? undefined : { opacity: 1, height: "auto" }} exit={reduced ? undefined : { opacity: 0, height: 0 }}>
                    <select
                      id="profile-civilStatus"
                      value={civilStatus}
                      onChange={(e) => setCivilStatus(e.target.value)}
                      className="mt-1.5 w-full min-h-10 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-blue-500 focus:outline-none"
                    >
                      <option value="">Select Status</option>
                      <option value="Single">Single</option>
                      <option value="Married">Married</option>
                      <option value="Divorced">Divorced</option>
                      <option value="Widowed">Widowed</option>
                    </select>
                  </motion.div>
                ) : (
                  <motion.div key="view" initial={reduced ? undefined : { opacity: 0 }} animate={reduced ? undefined : { opacity: 1 }}>
                    <p className="mt-1 text-sm font-medium text-slate-900">{civilStatus || "Not set"}</p>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {sex && (
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-600 font-semibold">Sex</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{sex}</p>
              </div>
            )}

            {industry && (
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-600 font-semibold">Industry</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{industry}</p>
              </div>
            )}

            {companyName && (
              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs uppercase tracking-wide text-slate-600 font-semibold">Company Name</p>
                <p className="mt-1 text-sm font-medium text-slate-900">{companyName}</p>
              </div>
            )}
          </div>

          {isEditing && (
            <button
              type="button"
              onClick={() => {
                setFullName(authFullName || "");
                setPhone(authPhone || "");
                setCivilStatus(authCivilStatus || "");
                setPhoneError("");
                setIsEditing(false);
              }}
              className="mt-4 min-h-11 rounded-xl border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
          )}
        </section>
      </div>
    </div>
    </Reveal>
  );
}

export default function Myprofile({ modal = false, onClose }: MyprofileProps) {
  if (modal) {
    return <ProfileBody modal={true} onClose={onClose} />;
  }

  return (
    <div className="min-h-screen px-4 py-8">
      <ProfileBody modal={false} />
    </div>
  );
}
