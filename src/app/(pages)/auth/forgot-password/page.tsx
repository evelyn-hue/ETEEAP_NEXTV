import type { Metadata } from "next";
import ForgotPasswordForm from "@/components/auth/forgot-password";
import InteriorPage from "@/components/shared/InteriorPage";

export const metadata: Metadata = { title: "Forgot Password" };

export default function ForgotPasswordPage() {
  return (
    <InteriorPage variant="auth" showFooter={false}>
      <ForgotPasswordForm />
    </InteriorPage>
  );
}