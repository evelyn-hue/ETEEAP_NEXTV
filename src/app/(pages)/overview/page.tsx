import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { OverView } from "@/components/overview";

export const metadata: Metadata = { title: "Program Overview" };

export default function LandPage() {
  return (
    <InteriorPage>
      <OverView />
    </InteriorPage>
  );
}
