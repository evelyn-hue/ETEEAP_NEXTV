import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const auth = await requireAuth(req);
    if (!auth.ok) return auth.response;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
    }
    const { user_type, industry, company_name, sex, is_business_owner } = body as Record<string, unknown>;
    const cleanEmail = auth.user.email.trim().toLowerCase();

    const updatePayload: Record<string, unknown> = {};
    if (user_type === "applicant" || user_type === "alumni") {
      updatePayload.user_type = user_type;
    }
    if (typeof industry === "string" && industry.trim()) {
      updatePayload.industry = industry.trim();
    }
    if (typeof company_name === "string" && company_name.trim()) {
      updatePayload.company_name = company_name.trim();
    }
    if (typeof sex === "string" && sex.trim()) {
      updatePayload.sex = sex.trim();
    }
    if (typeof is_business_owner === "string" && (is_business_owner === "Yes" || is_business_owner === "No")) {
      updatePayload.is_business_owner = is_business_owner;
    }

    if (Object.keys(updatePayload).length > 0) {
      const { error } = await supabaseServer
        .from("auth")
        .update(updatePayload)
        .eq("email", cleanEmail);

      // Silently succeed if optional columns haven't been migrated in Supabase yet
      if (error && error.code !== "42703" && !/column .* does not exist/i.test(error.message)) {
        return NextResponse.json({ success: false, error: error.message }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    return NextResponse.json({ success: false, error: message }, { status: 500 });
  }
}
