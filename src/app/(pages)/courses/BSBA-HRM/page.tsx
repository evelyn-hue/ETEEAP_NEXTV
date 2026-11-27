import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Bsba_hrm } from "@/components/courses";

export const metadata: Metadata = { title: "BSBA Human Resource Management" };

export default function LandPage() {
  return (
    <InteriorPage>
      <Bsba_hrm />
    </InteriorPage>
  );
}
