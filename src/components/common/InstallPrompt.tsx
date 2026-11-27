"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";

export default function InstallPrompt() {
  const reduced = useReducedMotion();
  const [deferredPrompt, setDeferredPrompt] = useState<Event | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isMobile, setIsMobile] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (window.matchMedia("(display-mode: standalone)").matches) return;

    const checkMobile = () => setIsMobile(window.innerWidth < 768);
    checkMobile();

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      if (window.innerWidth < 768) setShowPrompt(true);
    };

    window.addEventListener("beforeinstallprompt", handler);
    window.addEventListener("resize", checkMobile);
    return () => {
      window.removeEventListener("beforeinstallprompt", handler);
      window.removeEventListener("resize", checkMobile);
    };
  }, []);

  const handleInstall = () => {
    if (!deferredPrompt) return;
    (deferredPrompt as Event & { prompt: () => void }).prompt();
    setDeferredPrompt(null);
    setShowPrompt(false);
  };

  return (
    <AnimatePresence>
      {showPrompt && isMobile ? (
        <motion.div
          role="region"
          aria-label="Install app"
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: 20, scale: 0.97 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: 16, scale: 0.97 }}
          transition={{ type: "spring", stiffness: 380, damping: 30 }}
          className="fixed bottom-[max(1rem,env(safe-area-inset-bottom,0px))] left-[max(1rem,env(safe-area-inset-left,0px))] right-[max(1rem,env(safe-area-inset-right,0px))] z-50 flex items-center gap-3 rounded-2xl bg-primary p-4 text-white shadow-2xl ring-1 ring-white/15"
        >
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/20">
            <span className="text-lg font-bold text-trim">E</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold">Install ETEEAP Portal</p>
            <p className="text-xs text-blue-200">
              Add to home screen for quick access
            </p>
          </div>
          <button
            type="button"
            onClick={handleInstall}
            className="min-h-11 shrink-0 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-primary hover:bg-blue-50 transition-colors"
          >
            Install
          </button>
          <button
            type="button"
            onClick={() => setShowPrompt(false)}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-blue-200 hover:bg-white/10 hover:text-white transition-colors"
            aria-label="Dismiss install prompt"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
