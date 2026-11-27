import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = { title: "Application Review" };

export default function CivilStatusLayout({ children }: { children: ReactNode }) {
  return children;
}
