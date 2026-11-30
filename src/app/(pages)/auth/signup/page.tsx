import type { Metadata } from "next";
import { SignUp } from "@/components/auth";
import InteriorPage from "@/components/shared/InteriorPage";

export const metadata: Metadata = { title: "Sign Up" };

export default function SignUpPage() {
  return (
    <InteriorPage variant="auth" showFooter={false}>
      <SignUp />
    </InteriorPage>
  );
}