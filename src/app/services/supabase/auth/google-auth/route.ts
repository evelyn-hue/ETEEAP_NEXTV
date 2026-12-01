import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";

async function verifyGoogleToken(credential: string) {
  const response = await fetch("https://oauth2.googleapis.com/tokeninfo?id_token=" + credential);
  if (!response.ok) return null;
  return response.json();
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
    }
    const { credential, user_type } = body as { credential?: unknown; user_type?: unknown };
    if (typeof credential !== "string" || !credential.trim()) {
      return NextResponse.json({ success: false, error: "Google credential is required" }, { status: 400 });
    }

    const googleUser = await verifyGoogleToken(credential);
    if (!googleUser || !googleUser.email) {
      return NextResponse.json({ success: false, error: "Invalid Google credential" }, { status: 401 });
    }

    const cleanEmail = googleUser.email.trim().toLowerCase();
    const googleId = googleUser.sub;
    const requestedType = String(user_type || "").toLowerCase();
    const resolvedType = requestedType === "alumni" ? "alumni" : "applicant";

    let { data: existingUser, error: lookupError } = await supabaseServer
      .from("auth")
      .select("id, email, phone, civil_status, fullName, profilePicture, user_type, industry, company_name")
      .eq("email", cleanEmail)
      .single();

    if (lookupError && (lookupError.code === "42703" || /column .* does not exist/i.test(lookupError.message))) {
      ({ data: existingUser, error: lookupError } = await supabaseServer
        .from("auth")
        .select("id, email, phone, civil_status, fullName, profilePicture")
        .eq("email", cleanEmail)
        .single());
    }

    if (lookupError && lookupError.code !== "PGRST116") {
      return NextResponse.json({ success: false, error: lookupError.message }, { status: 500 });
    }

    let userData: Record<string, unknown>;
    let isNewUser = false;

    if (!existingUser) {
      isNewUser = true;
      const nameParts = (googleUser.name || "User").split(" ");
      const firstName = nameParts[0] || "";
      const lastName = nameParts.slice(1).join(" ") || "";

      const baseInsert = {
        email: cleanEmail,
        fullName: `${firstName} ${lastName}`.trim(),
        password: "",
        phone: "",
        civil_status: "Single",
      };

      let { data: newUser, error: insertError } = await supabaseServer
        .from("auth")
        .insert([{ ...baseInsert, user_type: resolvedType }])
        .select("id, email, phone, civil_status, fullName, profilePicture, user_type, industry, company_name")
        .single();

      if (insertError && (insertError.code === "42703" || /column .* does not exist/i.test(insertError.message))) {
        ({ data: newUser, error: insertError } = await supabaseServer
          .from("auth")
          .insert([baseInsert])
          .select("id, email, phone, civil_status, fullName, profilePicture")
          .single());
      }

      if (insertError || !newUser) {
        return NextResponse.json({ success: false, error: insertError?.message || "Failed to create user" }, { status: 500 });
      }

      userData = { ...(newUser as Record<string, unknown>), user_type: resolvedType };
    } else {
      userData = existingUser as Record<string, unknown>;
    }

    const effectiveUserType =
      (typeof userData.user_type === "string" && userData.user_type.toLowerCase()) ||
      (isNewUser ? resolvedType : "applicant");

    // Try to set google_id and email_verified — silently fail if columns missing
    await supabaseServer.from("auth").update({ email_verified: true }).eq("email", cleanEmail);
    await supabaseServer.from("auth").update({ google_id: googleId }).eq("email", cleanEmail);

    const jwtUser = {
      ...userData,
      role: cleanEmail === "admin@admin.com" ? "admin" : effectiveUserType,
    };
    const final_data = { data: [jwtUser] };
    const token = jwt.sign({ final_data }, process.env.JWT_SECRET || "", { expiresIn: "30d" });

    const cookieStore = await cookies();
    cookieStore.set({
      name: "token",
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });

    const missingApplicantInfo =
      effectiveUserType === "applicant" &&
      (isNewUser || !userData.industry || !userData.company_name);

    return NextResponse.json(
      {
        success: true,
        token,
        isNewUser,
        user_type: effectiveUserType,
        needsOnboarding: missingApplicantInfo,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
  }
}
