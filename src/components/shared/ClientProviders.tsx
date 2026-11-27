"use client";

import { useEffect, type ReactNode } from "react";
import { GoogleOAuthProvider } from "@react-oauth/google";
import { MotionConfig } from "framer-motion";
import { AuthProvider } from "@/context/AuthContext";
import InstallPrompt from "@/components/common/InstallPrompt";

export default function ClientProviders({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (typeof window === "undefined") return;
    const sw = navigator.serviceWorker;
    if (sw && !sw.controller) {
      sw.register("/sw.js").catch(() => {});
    }
  }, []);

  return (
    <MotionConfig reducedMotion="user">
      <GoogleOAuthProvider clientId={process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ""}>
        <AuthProvider>
          {children}
          <InstallPrompt />
        </AuthProvider>
      </GoogleOAuthProvider>
    </MotionConfig>
  );
}
