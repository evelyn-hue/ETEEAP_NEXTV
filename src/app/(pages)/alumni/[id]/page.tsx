import type { Metadata } from "next";
import InteriorPage from "@/components/shared/InteriorPage";
import AlumniPublicProfile from "@/components/alumni/AlumniPublicProfile";

export const metadata: Metadata = {
  title: "Alumni Profile",
};

export default async function AlumniProfilePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <InteriorPage>
      <AlumniPublicProfile id={id} />
    </InteriorPage>
  );
}
