import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Bsba_mm } from "@/components/courses";

export const metadata: Metadata = { title: "BSBA Marketing Management" };

export default function LandPage() {
  return (
    <InteriorPage>
      <Bsba_mm />
    </InteriorPage>
  );
}
