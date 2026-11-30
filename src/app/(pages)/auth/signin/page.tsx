import type { Metadata } from "next";
import { SignIn } from "@/components/auth";
import InteriorPage from "@/components/shared/InteriorPage";

export const metadata: Metadata = { title: "Sign In" };

export default function SignInPage() {
  return (
    <InteriorPage variant="auth" showFooter={false}>
      <SignIn />
    </InteriorPage>
  );
}