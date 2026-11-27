import type { Metadata } from "next";
import { Application } from "@/components/admin";
import AdminPage from "@/components/shared/AdminPage";

export const metadata: Metadata = { title: "Review Applications" };

export default function ApplicationPage() {
  return (
    <AdminPage>
      <Application />
    </AdminPage>
  );
}