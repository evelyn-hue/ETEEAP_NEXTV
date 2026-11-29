import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Myprofile } from "@/components/myprofile";

export const metadata: Metadata = { title: "Applicant Profile" };

export default function MyProfilePage() {
  return (
    <InteriorPage showFooter={false}>
      <Myprofile />
    </InteriorPage>
  );
}
