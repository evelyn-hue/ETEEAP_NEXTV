import { NextResponse, NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { cookies } from "next/headers";
import { sendOtpEmail } from "@/lib/resend";

function generateOtp() {
  return String(Math.floor(100000 + Math.random() * 900000));
}

export async function POST(req: NextRequest) {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
        return NextResponse.json({ success: false, error: "Invalid JSON body" }, { status: 400 });
    }

    const {
        email,
        phone,
        civil_status,
        password,
        fullName,
        user_type,
        industry,
        company_name,
        sex,
        is_business_owner,
    } = body as Record<string, unknown>;

    if (typeof email !== "string" || !email.trim()) {
        return NextResponse.json({ success: false, error: "Email is required" }, { status: 400 });
    }
    if (typeof password !== "string" || password.length < 6) {
        return NextResponse.json({ success: false, error: "Password must be at least 6 characters" }, { status: 400 });
    }

    const cleanEmail = email.trim().toLowerCase();
    const normalizedUserType = String(user_type || "").toLowerCase() === "alumni" ? "alumni" : "applicant";
    const normalizedBusinessOwner = String(is_business_owner || "").toLowerCase() === "yes" ? "Yes" : "No";

    try {
        const hashedPassword = await bcrypt.hash(password, 10);

        const basePayload: Record<string, unknown> = {
            email: cleanEmail,
            phone,
            civil_status,
            password: hashedPassword,
            fullName,
        };
        const extendedPayload: Record<string, unknown> = {
            ...basePayload,
            user_type: normalizedUserType,
            industry: industry ? String(industry).trim() : null,
            company_name: company_name ? String(company_name).trim() : null,
            sex: sex ? String(sex).trim() : null,
            is_business_owner: normalizedBusinessOwner,
        };

        // Try with email_verified + extended profile fields, fall back gracefully if columns don't exist
        let { error } = await supabaseServer.from("auth").insert([{ ...extendedPayload, email_verified: false }]);
        if (error && (error.code === "42703" || /column .* does not exist/i.test(error.message))) {
            ({ error } = await supabaseServer.from("auth").insert([extendedPayload]));
        }
        if (error && (error.code === "42703" || /column .* does not exist/i.test(error.message))) {
            ({ error } = await supabaseServer.from("auth").insert([{ ...basePayload, email_verified: false }]));
        }
        if (error && (error.code === "42703" || /column .* does not exist/i.test(error.message))) {
            ({ error } = await supabaseServer.from("auth").insert([basePayload]));
        }

        if (error) {
            const msg = String(error.message || "").toLowerCase();
            if (msg.includes("duplicate") || msg.includes("unique constraint") || (error.code && String(error.code) === "23505")) {
                return NextResponse.json({ success: false, error: "Email already exists" }, { status: 409 });
            }
            return NextResponse.json({ success: false, error: error.message }, { status: 500 });
        }

        // Try OTP flow — if columns don't exist, fall back to direct JWT
        const otp = generateOtp();
        const expiresAt = new Date(Date.now() + 10 * 60 * 1000).toISOString();

        const { error: otpError } = await supabaseServer
            .from("auth")
            .update({ otp_code: otp, otp_expires_at: expiresAt })
            .eq("email", cleanEmail);

        if (otpError && (otpError.message.includes("otp_code") || otpError.code === "42703")) {
            // OTP columns don't exist — fall back to direct JWT
            const { data: userData } = await supabaseServer.from("auth").select("id, email, phone, civil_status, fullName, profilePicture").eq("email", cleanEmail).limit(1);

            if (userData?.[0]) {
                const jwtUser = { ...userData[0], role: normalizedUserType };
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
                return NextResponse.json({ success: true, token }, { status: 200 });
            }
            return NextResponse.json({ success: true }, { status: 200 });
        }

        // OTP flow active
        try {
            await sendOtpEmail(cleanEmail, otp);
        } catch {
            console.log(`OTP for ${cleanEmail}: ${otp}`);
        }

        return NextResponse.json({ success: true, require_otp: true, email: cleanEmail }, { status: 200 });
    } catch (err) {
        console.log("Something Went Wrong: ", err);
        return NextResponse.json({ success: false, error: "An unexpected error occurred" }, { status: 500 });
    }
}