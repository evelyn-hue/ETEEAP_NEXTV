import type { Metadata } from "next";
import AdminApplications from "@/components/admin/applications";
import AdminPage from "@/components/shared/AdminPage";

export const metadata: Metadata = { title: "Verify Applications" };

export default function AdminApplicationsPage() {
  return (
    <AdminPage>
      <AdminApplications />
    </AdminPage>
  );
}