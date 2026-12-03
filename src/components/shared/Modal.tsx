"use client";

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";

let cachedDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedDisplayTransition !== undefined) return cachedDisplayTransition;
  if (
    typeof window === "undefined" ||
    !window.CSS?.supports?.("transition-behavior", "allow-discrete") ||
    !document.body
  ) {
    return false;
  }
  const probe = document.createElement("div");
  probe.style.cssText =
    "transition: display 1s allow-discrete !important; display: block;";
  document.body.appendChild(probe);
  getComputedStyle(probe).display;
  probe.style.display = "none";
  cachedDisplayTransition = getComputedStyle(probe).display === "block";
  probe.remove();
  return cachedDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== "undefined" &&
    Boolean(window.CSS?.supports?.("overlay", "auto")) &&
    canTransitionDisplay()
  );
}

export type ModalVariant = "dialog" | "sheet" | "drawer-left";
export type ModalSize = "sm" | "md" | "lg" | "xl";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  variant?: ModalVariant;
  size?: ModalSize;
  dismissible?: boolean;
  labelledBy?: string;
  label?: string;
  className?: string;
  children: ReactNode;
};

const sizeMap: Record<ModalSize, string> = {
  sm: "w-[min(calc(100dvw-2rem),24rem)]",
  md: "w-[min(calc(100dvw-2rem),28rem)]",
  lg: "w-[min(calc(100dvw-2rem),36rem)]",
  xl: "w-[min(calc(100dvw-2rem),42rem)]",
};

export default function Modal({
  open,
  onClose,
  variant = "dialog",
  size = "md",
  dismissible = true,
  labelledBy,
  label,
  className = "",
  children,
}: ModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  const closingRef = useRef(false);
  const [rendered, setRendered] = useState(open);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  const finishClose = (dialog: HTMLDialogElement) => {
    if (closingRef.current) return;
    closingRef.current = true;

    const closeNative = () => {
      dialog.removeAttribute("data-closing");
      if (dialog.open) {
        dialog.close();
      }
      closingRef.current = false;
      setRendered(false);
    };

    if (!supportsTopLayerExit()) {
      dialog.setAttribute("data-closing", "");
      const animations = dialog.getAnimations({ subtree: true });
      if (animations.length > 0) {
        void Promise.race([
          Promise.allSettled(animations.map((a) => a.finished)),
          new Promise((r) => setTimeout(r, 320)),
        ]).then(() => {
          closeNative();
        });
        return;
      }
    }

    closeNative();
  };

  useLayoutEffect(() => {
    if (open) {
      setRendered(true);
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && rendered) {
      dialog.removeAttribute("data-closing");
      closingRef.current = false;
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (!open && dialog.open) {
      finishClose(dialog);
    }
  }, [open, rendered]);

  // Keep DOM synchronized on native cancel / close events and Safari closedby geometry fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      if (!dismissible) return;
      onCloseRef.current();
    };

    const handleClose = () => {
      if (open && !closingRef.current) {
        onCloseRef.current();
      }
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);

    // Fallback light dismiss on Safari / browsers lacking HTMLDialogElement.closedBy
    let cleanupPointer: (() => void) | undefined;
    if (dismissible && !("closedBy" in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        );
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) {
          onCloseRef.current();
        }
        pressedOutside = false;
      };
      dialog.addEventListener("pointerdown", onDown);
      dialog.addEventListener("pointerup", onUp);
      cleanupPointer = () => {
        dialog.removeEventListener("pointerdown", onDown);
        dialog.removeEventListener("pointerup", onUp);
      };
    }

    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
      cleanupPointer?.();
    };
  }, [dismissible, open]);

  const variantClasses =
    variant === "sheet"
      ? "m-0 h-dvh w-dvw max-h-none max-w-none rounded-none border-0 bg-white p-0 shadow-2xl overflow-hidden"
      : variant === "drawer-left"
        ? "m-0 mr-auto h-dvh w-[min(85dvw,19rem)] max-h-none max-w-none rounded-r-2xl border-0 bg-white p-0 shadow-2xl overflow-y-auto"
        : `m-auto ${sizeMap[size]} max-h-[calc(100dvh-2rem)] max-w-none rounded-3xl border-0 bg-white p-0 shadow-2xl overflow-y-auto`;

  const closedByProps = {
    closedby: dismissible ? "any" : "none",
  } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      data-modal=""
      data-variant={variant}
      aria-labelledby={labelledBy}
      aria-label={!labelledBy ? label : undefined}
      className={
        rendered
          ? `${variantClasses} data-[closing]:pointer-events-none ${className}`
          : "hidden"
      }
      {...closedByProps}
    >
      {rendered ? children : null}
    </dialog>
  );
}
