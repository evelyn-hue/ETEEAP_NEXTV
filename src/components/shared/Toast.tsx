"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "info";

export type ToastState = {
  message: string;
  type: ToastType;
  title?: string;
} | null;

type ToastBannerProps = {
  toast: ToastState;
  onDismiss?: () => void;
  position?: "bottom-right" | "top-right";
};

export default function ToastBanner({
  toast,
  onDismiss,
  position = "bottom-right",
}: ToastBannerProps) {
  const reduced = useReducedMotion();

  const positionClass =
    position === "top-right"
      ? "top-[max(1rem,env(safe-area-inset-top))] right-[max(1rem,env(safe-area-inset-right))]"
      : "bottom-[max(1.25rem,env(safe-area-inset-bottom))] right-[max(1.25rem,env(safe-area-inset-right))]";

  return (
    <AnimatePresence>
      {toast ? (
        <motion.div
          role={toast.type === "error" ? "alert" : "status"}
          aria-live={toast.type === "error" ? "assertive" : "polite"}
          initial={reduced ? { opacity: 0 } : { opacity: 0, y: position === "top-right" ? -12 : 14, scale: 0.96 }}
          animate={reduced ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
          exit={reduced ? { opacity: 0 } : { opacity: 0, y: position === "top-right" ? -8 : 10, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 420, damping: 32 }}
          className={`fixed ${positionClass} z-[80] w-[min(calc(100dvw-2rem),24rem)] rounded-2xl border bg-white p-4 shadow-2xl ring-1 ring-slate-200/50`}
        >
          <div className="flex items-start gap-3">
            {toast.type === "success" ? (
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden="true" />
            ) : toast.type === "error" ? (
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" aria-hidden="true" />
            ) : (
              <Info className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" aria-hidden="true" />
            )}
            <div className="min-w-0 flex-1">
              <p
                className={`text-sm font-semibold ${
                  toast.type === "success"
                    ? "text-emerald-950"
                    : toast.type === "error"
                      ? "text-red-950"
                      : "text-slate-900"
                }`}
              >
                {toast.title ||
                  (toast.type === "success"
                    ? "Success"
                    : toast.type === "error"
                      ? "Error"
                      : "Notice")}
              </p>
              <p className="mt-0.5 text-sm leading-5 text-slate-600">{toast.message}</p>
            </div>
            {onDismiss ? (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss notification"
                className="icon-hit-target -mr-1 -mt-1 inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}
