"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import { useAuth } from "@/context/AuthContext";
import { Fetch_to } from "@/utilities";
import Modal from "@/components/shared/Modal";
import Skeleton from "@/components/shared/Skeleton";

import { FaBars, FaEnvelope, FaTimes, FaUserCircle } from "react-icons/fa";

type Jwt_props = {
  showProfile: boolean;
  email: string;
};

export default function HeaderPage({ showProfile, email }: Jwt_props) {
  const router = useRouter();
  const pathname = usePathname();
  const reduced = useReducedMotion();
  const headerId = useId();
  const {
    email: contextEmail,
    profilePicture,
    isLoggedIn,
    logout,
    isAdmin,
    role,
    loading: authLoading,
  } = useAuth();
  const effectiveEmail = email || contextEmail;
  const profileHref = role === "alumni" ? "/alumni/alumniform" : "/myprofile";

  const [profileOpen, setProfileOpen] = useState(false);
  const [notificationOpen, setNotificationOpen] = useState(false);
  const [isMobileNavOpen, setIsMobileNavOpen] = useState(false);
  const [isCompactWidth, setIsCompactWidth] = useState(false);
  const [notifications, setNotifications] = useState<
    Array<{
      id: number;
      created_at: string;
      user: string;
      actions: string;
      details: string;
    }>
  >([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationError, setNotificationError] = useState("");
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>([]);

  useEffect(() => {
    if (!effectiveEmail || typeof window === "undefined") return;
    try {
      const raw = localStorage.getItem(`eteeap-read-notifications-${effectiveEmail.toLowerCase()}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setReadNotificationIds(parsed.map(String));
      }
    } catch {
      // ignore storage errors
    }
  }, [effectiveEmail]);

  const markNotificationsRead = (ids: Array<number | string>) => {
    if (ids.length === 0) return;
    setReadNotificationIds((prev) => {
      const merged = Array.from(new Set([...prev, ...ids.map(String)]));
      if (effectiveEmail && typeof window !== "undefined") {
        try {
          localStorage.setItem(
            `eteeap-read-notifications-${effectiveEmail.toLowerCase()}`,
            JSON.stringify(merged.slice(-100))
          );
        } catch {
          // ignore
        }
      }
      return merged;
    });
  };

  const unreadCount = notifications.filter(
    (n) => !readNotificationIds.includes(String(n.id))
  ).length;

  const rightControlsRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateWidth = () => {
      setIsCompactWidth(window.innerWidth < 800);
    };

    updateWidth();
    window.addEventListener("resize", updateWidth);
    return () => window.removeEventListener("resize", updateWidth);
  }, []);

  useEffect(() => {
    if (!isCompactWidth) {
      setIsMobileNavOpen(false);
    }
  }, [isCompactWidth]);

  // Dismiss open popovers on outside click or Escape
  useEffect(() => {
    if (!profileOpen && !notificationOpen) return;

    const handlePointerDown = (e: PointerEvent) => {
      if (!rightControlsRef.current?.contains(e.target as Node)) {
        setProfileOpen(false);
        setNotificationOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setProfileOpen(false);
        setNotificationOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [profileOpen, notificationOpen]);

  const fetchNotifications = async () => {
    if (!effectiveEmail) return;
    setNotificationsLoading(true);
    setNotificationError("");

    const response = await Fetch_to("/services/supabase/activity_logs", {
      mode: "list",
      user: effectiveEmail,
      page: 1,
      limit: 5,
    });

    if (response.success) {
      const payload = Array.isArray(response.data?.message)
        ? response.data.message
        : [];
      setNotifications(payload);
    } else {
      setNotifications([]);
      setNotificationError(response.message || "Unable to load notifications.");
    }

    setNotificationsLoading(false);
  };

  useEffect(() => {
    if (isLoggedIn && effectiveEmail) {
      void fetchNotifications();
    }
  }, [isLoggedIn, effectiveEmail]);

  const handleProfileClick = () => {
    setProfileOpen((prev) => !prev);
    setNotificationOpen(false);
  };

  const navItems = [
    { label: "Home", path: "/" },
    { label: "About", path: "/overview" },
    { label: "Programs", path: "/courses" },
    { label: "Alumni", path: "/alumni" },
    { label: "News & Events", path: "/news" },
    { label: "FAQ's", path: "/question" },
    ...(isLoggedIn && !isAdmin
      ? [{ label: "My Application", path: "/form/applicationstatus" }]
      : []),
    ...(isAdmin ? [{ label: "Admin", path: "/admin" }] : []),
  ];

  const isNavActive = (path: string) =>
    path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`);

  const springPopover = reduced
    ? { duration: 0.1 }
    : { type: "spring" as const, stiffness: 460, damping: 32 };

  return (
    <header
      className="fixed top-0 left-0 z-50 w-full border-b border-slate-200/60 bg-white/88 backdrop-blur-md pt-[env(safe-area-inset-top,0px)]"
      style={{ viewTransitionName: "site-header" }}
    >
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-[max(1.25rem,env(safe-area-inset-left))] py-2.5">
        {/* LEFT BRAND & COMPACT MENU TRIGGER */}
        <div className="flex items-center gap-3">
          {isCompactWidth ? (
            <button
              type="button"
              aria-label={isMobileNavOpen ? "Close navigation menu" : "Open navigation menu"}
              aria-expanded={isMobileNavOpen}
              onClick={() => setIsMobileNavOpen((prev) => !prev)}
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl text-slate-700 hover:bg-slate-100 transition-colors"
            >
              {isMobileNavOpen ? (
                <FaTimes className="text-xl" aria-hidden="true" />
              ) : (
                <FaBars className="text-xl" aria-hidden="true" />
              )}
            </button>
          ) : null}
          <Link
            href="/"
            className="text-lg font-bold tracking-tight text-primary hover:opacity-90 transition-opacity text-trim whitespace-nowrap"
          >
            LCCB ETEEAP
          </Link>
        </div>

        {/* CENTER NAVIGATION (Semantic links + Shared Element active bar) */}
        <nav
          aria-label="Primary"
          className={`${isCompactWidth ? "hidden" : "block"} text-sm font-medium text-slate-700`}
        >
          <LayoutGroup id={`header-nav-${headerId}`}>
            <ul className="flex items-center gap-2 lg:gap-5">
              {navItems.map((item) => {
                const active = isNavActive(item.path);
                return (
                  <li key={item.path} className="relative">
                    <Link
                      href={item.path}
                      aria-current={active ? "page" : undefined}
                      className={`relative inline-flex items-center px-2.5 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? "text-blue-700 font-semibold"
                          : "text-slate-700 hover:text-blue-600 hover:bg-slate-100/70"
                      }`}
                    >
                      <span>{item.label}</span>
                      {active ? (
                        <motion.span
                          layoutId="header-active-underline"
                          aria-hidden="true"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          className="absolute inset-x-2 bottom-0.5 h-0.5 rounded-full bg-blue-600"
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </LayoutGroup>
        </nav>

        {/* RIGHT CONTROLS */}
        <div ref={rightControlsRef} className="relative flex items-center gap-2 sm:gap-3">
          {authLoading ? (
            <div className="flex items-center gap-2" aria-hidden="true">
              <Skeleton className="h-9 w-20 rounded-lg" />
              <Skeleton className="h-9 w-9 rounded-full" />
            </div>
          ) : (showProfile || isLoggedIn) && isLoggedIn ? (
            <>
              <div className="relative inline-block">
                <button
                  type="button"
                  aria-label={`Notifications${unreadCount > 0 ? ` (${unreadCount})` : ""}`}
                  aria-expanded={notificationOpen}
                  onClick={() => {
                    const nextOpen = !notificationOpen;
                    setNotificationOpen(nextOpen);
                    setProfileOpen(false);
                    if (nextOpen) {
                      markNotificationsRead(notifications.map((n) => n.id));
                      if (effectiveEmail) {
                        void fetchNotifications();
                      }
                    }
                  }}
                  className="relative inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-600 hover:bg-slate-100 hover:text-blue-600 transition-colors cursor-pointer"
                >
                  <FaEnvelope className="text-lg" aria-hidden="true" />
                  {unreadCount > 0 ? (
                    <span className="tabular-nums absolute right-1 top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-bold text-white shadow-xs">
                      {unreadCount}
                    </span>
                  ) : null}
                </button>

                <AnimatePresence>
                  {notificationOpen ? (
                    <motion.div
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -6 }}
                      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -6 }}
                      transition={springPopover}
                      style={{ transformOrigin: "top right" }}
                      className="absolute right-0 mt-2 w-[min(calc(100dvw-2rem),21rem)] rounded-2xl border border-slate-200 bg-white shadow-2xl z-50 overflow-hidden"
                      role="region"
                      aria-label="Recent notifications"
                    >
                      <div className="border-b border-slate-100 px-4 py-3.5">
                        <h2 className="font-bold text-base text-slate-900">Notifications</h2>
                      </div>

                      <div className="max-h-96 overflow-y-auto overscroll-contain">
                        {notificationsLoading ? (
                          <div className="space-y-3 p-4">
                            <Skeleton count={3} className="h-12 w-full rounded-xl" />
                          </div>
                        ) : notificationError ? (
                          <div className="p-4 text-sm text-red-600" role="alert">
                            {notificationError}
                          </div>
                        ) : notifications.length === 0 ? (
                          <div className="p-6 text-center text-sm text-slate-500">
                            No notifications yet.
                          </div>
                        ) : (
                          notifications.map((notification) => {
                            const href = (() => {
                              const a = String(notification.actions || "").toLowerCase();
                              if (a.includes("alumni")) return "/alumni/alumniform";
                              if (a.includes("update profile")) return profileHref;
                              if (a.includes("remind admin")) return "/admin";
                              if (a.includes("draft") || a.includes("deleted")) return "/form/draft";
                              return "/form/applicationstatus";
                            })();
                            return (
                              <button
                                key={notification.id}
                                type="button"
                                onClick={() => {
                                  markNotificationsRead([notification.id]);
                                  setNotificationOpen(false);
                                  router.push(href);
                                }}
                                className="w-full border-b border-slate-100 p-4 text-left last:border-b-0 hover:bg-slate-50 transition-colors"
                              >
                                <p className="text-sm font-semibold text-slate-900">
                                  {notification.actions}
                                </p>
                                <p className="mt-1 text-sm text-slate-600">
                                  {notification.details}
                                </p>
                                <span className="mt-1.5 block text-xs text-slate-500 tabular-nums">
                                  {new Date(notification.created_at).toLocaleString()}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>

              <div className="relative">
                <button
                  type="button"
                  onClick={handleProfileClick}
                  aria-label="Account menu"
                  aria-expanded={profileOpen}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  {profilePicture ? (
                    <div className="h-8 w-8 overflow-hidden rounded-full border-2 border-slate-300">
                      <Image
                        key={`profile-${profilePicture}`}
                        src={profilePicture}
                        alt=""
                        width={32}
                        height={32}
                        className="h-full w-full object-cover"
                        unoptimized
                      />
                    </div>
                  ) : (
                    <FaUserCircle
                      className="text-2xl text-slate-600"
                      aria-hidden="true"
                    />
                  )}
                </button>

                <AnimatePresence>
                  {profileOpen ? (
                    <motion.div
                      initial={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -6 }}
                      animate={reduced ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
                      exit={reduced ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: -6 }}
                      transition={springPopover}
                      style={{ transformOrigin: "top right" }}
                      className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-3.5 text-sm shadow-2xl z-50"
                    >
                      <p className="mb-3 truncate border-b border-slate-100 pb-2.5 text-xs font-semibold text-slate-600">
                        {email || "No email found"}
                      </p>
                      <div className="space-y-1.5">
                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => {
                              router.push("/admin");
                              setProfileOpen(false);
                            }}
                            className="w-full rounded-xl bg-purple-600 px-3.5 py-2.5 text-left font-medium text-white hover:bg-purple-700 transition-colors"
                          >
                            Admin Dashboard
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setProfileOpen(false);
                            router.push(profileHref);
                          }}
                          className="w-full rounded-xl bg-blue-600 px-3.5 py-2.5 text-left font-medium text-white hover:bg-blue-700 transition-colors"
                        >
                          Account Info
                        </button>
                        {!isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                router.push("/form/applicationstatus");
                                setProfileOpen(false);
                              }}
                              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-left font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                            >
                              My Application
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                router.push("/form/draft");
                                setProfileOpen(false);
                              }}
                              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-left font-medium text-slate-700 hover:bg-slate-50 transition-colors"
                            >
                              Drafts
                            </button>
                          </>
                        )}
                        <button
                          type="button"
                          onClick={async () => {
                            setProfileOpen(false);
                            await logout();
                            router.push("/");
                          }}
                          className="w-full rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-left font-semibold text-red-700 hover:bg-red-100 transition-colors"
                        >
                          Sign Out
                        </button>
                      </div>
                    </motion.div>
                  ) : null}
                </AnimatePresence>
              </div>
            </>
          ) : (
            <div className="flex items-center gap-2 sm:gap-3">
              <Link
                href="/auth/signin"
                className="inline-flex min-h-10 items-center px-3 py-2 text-sm font-medium text-slate-700 hover:text-blue-600 transition-colors rounded-lg whitespace-nowrap"
              >
                Sign In
              </Link>

              <Link
                href="/auth/signup"
                className="inline-flex min-h-10 items-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition-colors shadow-xs whitespace-nowrap"
              >
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* MOBILE DRAWER USING NATIVE TOP-LAYER DIALOG */}
      <Modal
        open={isCompactWidth && isMobileNavOpen}
        onClose={() => setIsMobileNavOpen(false)}
        variant="drawer-left"
        label="Mobile Navigation"
      >
        <nav aria-label="Mobile" className="flex h-full flex-col bg-white p-5 safe-top safe-bottom">
          <div className="mb-6 flex items-center justify-between border-b border-slate-100 pb-4">
            <span className="text-lg font-bold tracking-tight text-primary">LCCB ETEEAP</span>
            <button
              type="button"
              onClick={() => setIsMobileNavOpen(false)}
              aria-label="Close navigation menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full text-slate-500 hover:bg-slate-100"
            >
              <FaTimes className="text-lg" aria-hidden="true" />
            </button>
          </div>

          <ul className="flex-1 space-y-1 text-sm font-medium text-slate-700">
            {navItems.map((item) => {
              const active = isNavActive(item.path);
              return (
                <li key={item.path}>
                  <Link
                    href={item.path}
                    aria-current={active ? "page" : undefined}
                    onClick={() => setIsMobileNavOpen(false)}
                    className={`flex min-h-11 items-center justify-between rounded-xl px-4 py-2.5 transition-colors ${
                      active
                        ? "bg-blue-50 font-semibold text-blue-700 border-l-4 border-blue-600"
                        : "hover:bg-slate-50 hover:text-blue-600"
                    }`}
                  >
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>

          <div className="mt-6 border-t border-slate-200 pt-5">
            {isLoggedIn ? (
              <div className="flex flex-col gap-2.5">
                <Link
                  href={profileHref}
                  onClick={() => setIsMobileNavOpen(false)}
                  className="flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700 transition"
                >
                  Account Info
                </Link>
                <button
                  type="button"
                  onClick={async () => {
                    setIsMobileNavOpen(false);
                    await logout();
                    router.push("/");
                  }}
                  className="w-full min-h-11 rounded-xl border border-red-200 bg-red-50 py-2.5 text-center font-semibold text-red-700 hover:bg-red-100 transition"
                >
                  Sign Out
                </button>
              </div>
            ) : (
              <div className="flex flex-col gap-2.5">
                <Link
                  href="/auth/signin"
                  onClick={() => setIsMobileNavOpen(false)}
                  className="flex min-h-11 w-full items-center justify-center rounded-xl border border-slate-300 py-2.5 font-medium text-slate-700 hover:bg-slate-50"
                >
                  Sign In
                </Link>
                <Link
                  href="/auth/signup"
                  onClick={() => setIsMobileNavOpen(false)}
                  className="flex min-h-11 w-full items-center justify-center rounded-xl bg-blue-600 py-2.5 font-semibold text-white hover:bg-blue-700"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </nav>
      </Modal>
    </header>
  );
}
