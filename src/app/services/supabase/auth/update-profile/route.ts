import { NextResponse, NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { requireAuth, isAdminUser } from "@/lib/auth";
import { sanitizeHttpUrl } from "@/lib/alumni";

export async function POST(req: NextRequest) {
    try {
        const authResult = await requireAuth(req);
        if (!authResult.ok) return authResult.response;

        const caller = authResult.user;
        const isCallerAdmin = isAdminUser(caller);

        const body = await req.json().catch(() => null);
        if (!body || typeof body !== "object" || Array.isArray(body)) {
            return NextResponse.json(
                { success: false, error: "Invalid JSON body" },
                { status: 400 }
            );
        }

        const { email, fullName, phone, civil_status, profile_pic } = body;
        const targetEmail = String(email ?? caller.email ?? "").trim().toLowerCase();

        if (!targetEmail) {
            return NextResponse.json(
                { success: false, error: "Email is required" },
                { status: 400 }
            );
        }

        if (!isCallerAdmin && caller.email.toLowerCase() !== targetEmail) {
            return NextResponse.json(
                { success: false, error: "Access denied" },
                { status: 403 }
            );
        }

        const updateData: Record<string, unknown> = {};
        
        if (fullName !== undefined) updateData.fullName = String(fullName).trim();
        if (phone !== undefined) updateData.phone = String(phone).trim();
        if (civil_status !== undefined) updateData.civil_status = String(civil_status).trim();
        if (profile_pic !== undefined) {
            if (profile_pic === null || profile_pic === "") {
                updateData.profilePicture = null;
            } else {
                const safePic = sanitizeHttpUrl(String(profile_pic));
                if (!safePic) {
                    return NextResponse.json(
                        { success: false, error: "Invalid profile picture URL" },
                        { status: 400 }
                    );
                }
                updateData.profilePicture = safePic;
            }
        }

        if (Object.keys(updateData).length === 0) {
            return NextResponse.json(
                { success: false, error: "No fields to update" },
                { status: 400 }
            );
        }

        const { data, error } = await supabaseServer
            .from("auth")
            .update(updateData)
            .eq("email", targetEmail)
            .select("id, email, fullName, phone, civil_status, profilePicture");

        if (error) {
            return NextResponse.json(
                { success: false, error: error.message },
                { status: 500 }
            );
        }

        if (!data || data.length === 0) {
            return NextResponse.json(
                { success: false, error: "User not found" },
                { status: 404 }
            );
        }

        return NextResponse.json(
            { success: true, data: data[0] },
            { status: 200 }
        );
    } catch (error) {
        console.log("Something Went Wrong: ", error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" },
            { status: 500 }
        );
    }
}
