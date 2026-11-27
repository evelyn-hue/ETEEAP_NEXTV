import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: {
    default: "Admin Dashboard",
    template: "%s | LCCB ETEEAP",
  },
};

export default function AdminSectionLayout({ children }: { children: ReactNode }) {
  return children;
}
