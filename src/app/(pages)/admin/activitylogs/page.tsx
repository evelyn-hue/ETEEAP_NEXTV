import type { Metadata } from "next";
import { ActivityLog } from "@/components/admin";
import AdminPage from "@/components/shared/AdminPage";

export const metadata: Metadata = { title: "Activity Logs" };

export default function ApplicationPage() {
  return (
    <AdminPage>
      <ActivityLog />
    </AdminPage>
  );
}