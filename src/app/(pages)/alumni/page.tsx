import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Alumni } from "@/components/alumni";

export const metadata: Metadata = { title: "Alumni Feed" };

export default function LandPage() {
  return (
    <InteriorPage>
      <Alumni />
    </InteriorPage>
  );
}
