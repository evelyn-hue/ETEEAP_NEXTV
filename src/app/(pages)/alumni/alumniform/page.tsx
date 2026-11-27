import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { AlumniForm } from "@/components/alumni";

export const metadata: Metadata = { title: "Alumni Profile Form" };

export default function LandPage() {
  return (
    <InteriorPage>
      <AlumniForm />
    </InteriorPage>
  );
}
