"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  FiBookOpen,
  FiFileText,
  FiHome,
  FiLogOut,
  FiMenu,
  FiSettings,
  FiUsers,
  FiX,
} from "react-icons/fi";
import { LayoutGroup, motion } from "framer-motion";
import { Fetch_to } from "@/utilities";
import { useAuth } from "@/context/AuthContext";
import api_link from "@/config/api_link.json";
import Modal from "@/components/shared/Modal";

type NavItem = {
  href: string;
  label: string;
  icon: typeof FiHome;
  badge?: number;
};

function SidenavNavItems({
  counts,
  onNavigate,
  layoutGroupId,
}: {
  counts: { pendingApplications: number; pendingAlumni: number };
  onNavigate?: () => void;
  layoutGroupId: string;
}) {
  const pathname = usePathname();
  const navItems: NavItem[] = [
    { href: "/admin", label: "Dashboard", icon: FiHome },
    {
      href: "/admin/application",
      label: "Applications",
      icon: FiFileText,
      badge: counts.pendingApplications,
    },
    {
      href: "/admin/adminalumni",
      label: "Alumni",
      icon: FiFileText,
      badge: counts.pendingAlumni,
    },
    { href: "/admin/content", label: "Content", icon: FiBookOpen },
    { href: "/admin/activitylogs", label: "Activity Logs", icon: FiUsers },
    { href: "/admin/setting", label: "Settings", icon: FiSettings },
  ];

  return (
    <LayoutGroup id={layoutGroupId}>
      <nav aria-label="Admin" className="flex-1 space-y-1 overflow-y-auto px-3 py-6">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={isActive ? "page" : undefined}
              onClick={onNavigate}
              className="relative flex min-h-11 items-center rounded-xl px-4 py-2.5 transition-colors hover:bg-white/10"
            >
              {isActive ? (
                <motion.span
                  layoutId="admin-sidenav-active-pill"
                  aria-hidden="true"
                  transition={{ type: "spring", stiffness: 380, damping: 32 }}
                  className="absolute inset-0 rounded-xl bg-white/15 border-l-4 border-white/90"
                />
              ) : null}
              <span className="relative z-10 flex w-full items-center gap-3 min-w-0">
                <Icon
                  size={18}
                  aria-hidden="true"
                  className={isActive ? "text-white shrink-0" : "text-blue-200 shrink-0"}
                />
                <span
                  className={`text-sm font-medium truncate ${isActive ? "text-white font-semibold" : "text-blue-100"}`}
                >
                  {item.label}
                </span>
                {item.badge && item.badge > 0 ? (
                  <span className="tabular-nums ml-auto inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-bold text-white">
                    {item.badge}
                  </span>
                ) : null}
              </span>
            </Link>
          );
        })}
      </nav>
    </LayoutGroup>
  );
}

function SidebarShell({
  onNavigate,
  counts,
  onLogoutConfirm,
  layoutGroupId,
}: {
  onNavigate?: () => void;
  counts: { pendingApplications: number; pendingAlumni: number };
  onLogoutConfirm: () => void;
  layoutGroupId: string;
}) {
  return (
    <aside className="flex h-full w-64 flex-col bg-linear-to-b from-blue-900 to-blue-800 text-white shadow-xl safe-top safe-bottom">
      <div className="flex h-20 items-center gap-3 border-b border-white/10 px-5">
        <div className="shrink-0">
          <Image
            src="/ETEEAP_LOGO.png"
            alt="LCCB ETEEAP"
            width={44}
            height={44}
            className="rounded-lg"
          />
        </div>
        <div className="flex-1 min-w-0">
          <h1 className="text-base font-bold leading-tight">Admin Panel</h1>
          <p className="text-[11px] text-blue-200/80">ETEEAP System</p>
        </div>
        {onNavigate && (
          <button
            type="button"
            onClick={onNavigate}
            className="inline-flex h-10 w-10 items-center justify-center rounded-full text-white/80 hover:bg-white/10 md:hidden"
            aria-label="Close navigation"
          >
            <FiX size={18} aria-hidden="true" />
          </button>
        )}
      </div>

      <SidenavNavItems
        counts={counts}
        onNavigate={onNavigate}
        layoutGroupId={layoutGroupId}
      />

      <div className="border-t border-white/10 p-3">
        <button
          type="button"
          onClick={onLogoutConfirm}
          className="flex min-h-11 w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-blue-100 transition-colors hover:bg-white/10 cursor-pointer"
        >
          <FiLogOut size={18} aria-hidden="true" />
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
}

export default function Sidenav() {
  const router = useRouter();
  const { logout } = useAuth();
  const [open, setOpen] = useState(false);
  const [counts, setCounts] = useState({
    pendingApplications: 0,
    pendingAlumni: 0,
  });

  useEffect(() => {
    const loadCounts = async () => {
      const response = await Fetch_to("/services/supabase/dashboard/statistics", {});
      const payload = response.data?.data || response.data || {};
      if (response.success) {
        setCounts({
          pendingApplications: Number(payload.pendingReview ?? 0),
          pendingAlumni: Number(payload.pendingAlumni ?? 0),
        });
      }
    };

    void loadCounts();
  }, []);

  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);

  const handleLogout = async () => {
    try {
      await Fetch_to(api_link.jwt.deauth);
    } finally {
      logout();
      router.push("/auth/signin");
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed left-[max(1rem,env(safe-area-inset-left,0px))] top-[max(1rem,env(safe-area-inset-top,0px))] z-40 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-blue-900 text-white shadow-lg md:hidden hover:bg-blue-800 transition-colors"
        aria-label="Open navigation"
        aria-expanded={open}
      >
        <FiMenu size={20} aria-hidden="true" />
      </button>

      <div className="hidden md:fixed md:left-0 md:top-0 md:z-40 md:block md:h-dvh">
        <SidebarShell
          counts={counts}
          layoutGroupId="admin-sidenav-desktop"
          onLogoutConfirm={() => setShowLogoutConfirm(true)}
        />
      </div>

      <Modal
        open={open}
        onClose={() => setOpen(false)}
        variant="drawer-left"
        label="Admin Navigation"
        className="w-64 bg-blue-900 p-0"
      >
        <SidebarShell
          onNavigate={() => setOpen(false)}
          counts={counts}
          layoutGroupId="admin-sidenav-mobile"
          onLogoutConfirm={() => {
            setOpen(false);
            setShowLogoutConfirm(true);
          }}
        />
      </Modal>

      <Modal
        open={showLogoutConfirm}
        onClose={() => setShowLogoutConfirm(false)}
        size="sm"
        labelledBy="admin-logout-title"
      >
        <div className="p-6">
          <h2 id="admin-logout-title" className="text-lg font-bold text-slate-900">
            Confirm Logout
          </h2>
          <p className="mt-1.5 text-sm text-slate-600">
            Are you sure you want to logout?
          </p>
          <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button
              type="button"
              autoFocus
              onClick={() => setShowLogoutConfirm(false)}
              className="flex-1 min-h-11 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={async () => {
                setShowLogoutConfirm(false);
                await handleLogout();
              }}
              className="flex-1 min-h-11 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700"
            >
              Logout
            </button>
          </div>
        </div>
      </Modal>

      <div className="md:ml-64" />
    </>
  );
}
