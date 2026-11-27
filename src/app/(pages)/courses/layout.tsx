import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "Programs & Courses",
    template: "%s | LCCB ETEEAP",
  },
};

export default function CoursesSectionLayout({ children }: { children: ReactNode }) {
  return children;
}
