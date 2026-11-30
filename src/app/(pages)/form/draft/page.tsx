import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Draft } from "@/components/form";

export const metadata: Metadata = { title: "Saved Drafts" };

export default function LandPage() {
  return (
    <InteriorPage>
      <Draft />
    </InteriorPage>
  );
}
