import type { Metadata } from "next";
import AdminContent from "@/components/admin/content";
import AdminPage from "@/components/shared/AdminPage";

export const metadata: Metadata = { title: "Manage Content" };

export default function AdminContentPage() {
  return (
    <AdminPage>
      <AdminContent />
    </AdminPage>
  );
}
