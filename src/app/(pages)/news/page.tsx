import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import { Content } from "@/components/content";

export const metadata: Metadata = { title: "News & Events" };

export default function NewsPage() {
  return (
    <InteriorPage>
      <Content />
    </InteriorPage>
  );
}
