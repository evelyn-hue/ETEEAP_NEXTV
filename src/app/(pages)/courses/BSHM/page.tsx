import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Bshm } from "@/components/courses";

export const metadata: Metadata = { title: "BS in Hospitality Management" };

export default function LandPage() {
  return (
    <InteriorPage>
      <Bshm />
    </InteriorPage>
  );
}
