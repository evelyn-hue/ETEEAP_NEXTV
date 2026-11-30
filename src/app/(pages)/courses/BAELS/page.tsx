import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Baels } from "@/components/courses";

export const metadata: Metadata = { title: "BA in English Language Studies" };

export default function LandPage() {
  return (
    <InteriorPage>
      <Baels />
    </InteriorPage>
  );
}
