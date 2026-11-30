import type { Metadata } from "next";
import { Setting } from "@/components/admin";
import AdminPage from "@/components/shared/AdminPage";

export const metadata: Metadata = { title: "Admin Settings" };

export default function ApplicationPage() {
  return (
    <AdminPage>
      <Setting />
    </AdminPage>
  );
}