import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Question } from "@/components/question";

export const metadata: Metadata = { title: "Frequently Asked Questions" };

export default function LandPage() {
  return (
    <InteriorPage>
      <Question />
    </InteriorPage>
  );
}
