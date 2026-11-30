import type { Metadata } from "next";
import { AdminAlumni } from "@/components/admin";
import AdminPage from "@/components/shared/AdminPage";

export const metadata: Metadata = { title: "Alumni Management" };

export default function ApplicationPage() {
  return (
    <AdminPage>
      <AdminAlumni />
    </AdminPage>
  );
}