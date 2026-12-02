import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { requireAdmin } from "@/lib/auth";

const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;

    const body = await req.json().catch(() => ({}));
    const { id } = body;

    if (!id) {
      return NextResponse.json(
        { success: false, error: "ID is required" },
        { status: 400 },
      );
    }

    const cleanId = String(id).trim();
    const cutoffIso = new Date(Date.now() - THIRTY_DAYS_MS).toISOString();

    // Purge expired records before attempting restore
    await supabaseServer
      .from("alumni_profiles")
      .delete()
      .not("deleted_at", "is", null)
      .lt("deleted_at", cutoffIso);

    const { data: existing, error: fetchError } = await supabaseServer
      .from("alumni_profiles")
      .select("id, deleted_at")
      .eq("id", cleanId)
      .limit(1);

    if (fetchError) {
      console.error("Supabase restore lookup error:", fetchError);
      return NextResponse.json(
        { success: false, error: fetchError.message },
        { status: 500 },
      );
    }

    if (!existing || existing.length === 0) {
      return NextResponse.json(
        { success: false, error: "Alumni profile not found or permanently deleted" },
        { status: 404 },
      );
    }

    if (!existing[0].deleted_at) {
      return NextResponse.json(
        { success: false, error: "Alumni profile is not in the Trash Bin" },
        { status: 400 },
      );
    }

    const { data, error } = await supabaseServer
      .from("alumni_profiles")
      .update({
        deleted_at: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", cleanId)
      .select("id, deleted_at");

    if (error) {
      console.error("Supabase restore error:", error);
      return NextResponse.json(
        { success: false, error: error.message },
        { status: 500 },
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Alumni profile restored successfully",
        data: data?.[0] ?? { id: cleanId, deleted_at: null },
      },
      { status: 200 },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error:", message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 },
    );
  }
}
