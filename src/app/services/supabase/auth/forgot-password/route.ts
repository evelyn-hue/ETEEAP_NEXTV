import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import jwt from "jsonwebtoken";
import { sendResetEmail } from "@/lib/resend";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
    }
    const { email } = body as { email?: unknown };
    if (typeof email !== "string" || !email.trim()) {
      return NextResponse.json({ success: false, error: "Email is required" }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();

    const { data: user } = await supabaseServer
      .from("auth")
      .select("id, email")
      .eq("email", cleanEmail)
      .single();

    if (!user) {
      return NextResponse.json(
        { success: true, message: "If the email exists, a reset link has been sent." },
        { status: 200 }
      );
    }

    const resetToken = jwt.sign({ email: cleanEmail }, process.env.JWT_SECRET || "", { expiresIn: "15m" });
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    await supabaseServer
      .from("auth")
      .update({ reset_token: resetToken, reset_token_expires_at: expiresAt })
      .eq("email", cleanEmail);

    const host = req.headers.get("x-forwarded-host") || req.headers.get("host") || "";
    const origin = process.env.NEXT_PUBLIC_URL || (host ? `https://${host}` : req.nextUrl.origin || "http://localhost:3000");
    const resetLink = `${origin}/auth/reset-password?token=${resetToken}`;

    try {
      await sendResetEmail(cleanEmail, resetLink);
    } catch {
      // email send failed — non-critical
    }

    return NextResponse.json(
      { success: true, message: "If the email exists, a reset link has been sent." },
      { status: 200 }
    );
  } catch {
    return NextResponse.json({ success: false, error: "Something went wrong" }, { status: 500 });
  }
}
