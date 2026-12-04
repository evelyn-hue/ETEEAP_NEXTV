import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { requireAdmin } from "@/lib/auth";
import { normalizeProgram } from "@/lib/programs";

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;

    let body: { year?: string | null; course?: string | null } = {};
    try {
      body = (await req.json()) as typeof body;
    } catch { /* no body */ }

    const yearFilter = body?.year ? String(body.year).trim() : "";
    const courseFilter = body?.course ? String(body.course).trim() : "";

    let data: Array<Record<string, unknown>> | null = null;
    let error: { code?: string; message: string } | null = null;

    const primaryRes = await supabaseServer
      .from("auth")
      .select("email, user_type, is_business_owner, industry")
      .neq("email", "admin@admin.com");

    data = (primaryRes.data as Array<Record<string, unknown>> | null) ?? null;
    error = primaryRes.error;

    if (error && (error.code === "42703" || /column .* does not exist/i.test(error.message))) {
      const fallbackRes = await supabaseServer
        .from("auth")
        .select("email")
        .neq("email", "admin@admin.com");
      data = (fallbackRes.data as Array<Record<string, unknown>> | null) ?? null;
      error = fallbackRes.error;
    }

    if (error) {
      return NextResponse.json({ success: false, error: error.message }, { status: 500 });
    }

    const { data: formRows } = await supabaseServer
      .from("form")
      .select("email, program, isBusinessOwner, form_status, created_at");

    const formByEmail = new Map<
      string,
      { program?: string | null; isBusinessOwner?: string | null; form_status?: string | null; created_at?: string | null }
    >();
    for (const f of formRows ?? []) {
      const em = String(f.email ?? "").trim().toLowerCase();
      if (!em) continue;
      const status = String(f.form_status ?? "").toLowerCase().trim();
      if (status === "delete") continue;
      formByEmail.set(em, f);
    }

    const rows = (data ?? []) as Array<Record<string, unknown>>;
    const applicants = rows.filter(
      (r) => String(r.user_type ?? "applicant").toLowerCase() !== "alumni"
    );

    let employedCount = 0;
    let businessOwnerCount = 0;
    const industryMap = new Map<string, number>();
    const businessIndustryMap = new Map<string, number>();

    for (const row of applicants) {
      const email = String(row.email ?? "").trim().toLowerCase();
      const formRow = formByEmail.get(email);

      if (courseFilter) {
        if (!formRow?.program || normalizeProgram(formRow.program) !== normalizeProgram(courseFilter)) {
          continue;
        }
      }
      if (yearFilter) {
        if (!formRow?.created_at) continue;
        const appYear = String(new Date(formRow.created_at).getFullYear());
        if (appYear !== yearFilter && !yearFilter.includes(appYear)) {
          continue;
        }
      }

      const authIsOwner = String(row.is_business_owner ?? "").toLowerCase() === "yes";
      const formIsOwner = String(formRow?.isBusinessOwner ?? "").toLowerCase() === "yes";
      const isOwner = authIsOwner || formIsOwner;

      if (isOwner) {
        businessOwnerCount += 1;
      } else {
        employedCount += 1;
      }

      const rawIndustry = typeof row.industry === "string" ? row.industry.trim() : "";
      const industryLabel = rawIndustry || "Unspecified";
      industryMap.set(industryLabel, (industryMap.get(industryLabel) ?? 0) + 1);

      if (isOwner) {
        businessIndustryMap.set(
          industryLabel,
          (businessIndustryMap.get(industryLabel) ?? 0) + 1
        );
      }
    }

    const toSorted = (map: Map<string, number>) =>
      Array.from(map.entries())
        .map(([name, count]) => ({ name, count }))
        .sort((a, b) => b.count - a.count);

    return NextResponse.json(
      {
        success: true,
        data: {
          employmentStatus: [
            { name: "Employed", count: employedCount },
            { name: "Business Owners", count: businessOwnerCount },
          ],
          industryDistribution: toSorted(industryMap),
          businessOwnersByIndustry: toSorted(businessIndustryMap),
          totalBusinessOwners: businessOwnerCount,
        },
      },
      { status: 200 }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
