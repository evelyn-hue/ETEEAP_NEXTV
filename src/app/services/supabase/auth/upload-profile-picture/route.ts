import { NextResponse, NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { requireAuth, isAdminUser } from "@/lib/auth";

const ALLOWED_IMAGE_TYPES = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
]);
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
    try {
        const authResult = await requireAuth(req);
        if (!authResult.ok) return authResult.response;

        const caller = authResult.user;
        const isCallerAdmin = isAdminUser(caller);

        const formData = await req.formData();
        const rawFile = formData.get("file");
        const rawEmail = formData.get("email");

        if (!(rawFile instanceof File)) {
            return NextResponse.json(
                { success: false, error: "Valid image file is required" },
                { status: 400 }
            );
        }

        const targetEmail = (typeof rawEmail === "string" && rawEmail.trim() ? rawEmail : caller.email)
            .trim()
            .toLowerCase();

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

        if (!ALLOWED_IMAGE_TYPES.has(rawFile.type)) {
            return NextResponse.json(
                { success: false, error: "Only JPG, PNG, WebP, or GIF images are allowed" },
                { status: 400 }
            );
        }

        if (rawFile.size > MAX_IMAGE_SIZE) {
            return NextResponse.json(
                { success: false, error: "Profile picture must be 5MB or smaller" },
                { status: 400 }
            );
        }

        const buffer = await rawFile.arrayBuffer();
        const safeEmail = targetEmail.replace(/[^a-z0-9._-]/g, "_");
        const safeName = rawFile.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const fileName = `${safeEmail}-${Date.now()}-${safeName}`;
        const filePath = `profile_pic/${fileName}`;

        const { error: uploadError } = await supabaseServer.storage
            .from("profile_pic")
            .upload(filePath, buffer, {
                cacheControl: "3600",
                upsert: false,
                contentType: rawFile.type,
            });

        if (uploadError) {
            return NextResponse.json(
                { success: false, error: uploadError.message },
                { status: 500 }
            );
        }

        // Get the public URL
        const { data: publicUrlData } = supabaseServer.storage
            .from("profile_pic")
            .getPublicUrl(filePath);

        const profilePictureUrl = publicUrlData.publicUrl;

        // Update the auth table with the new profile picture URL
        const { data: updateData, error: updateError } = await supabaseServer
            .from("auth")
            .update({ profilePicture: profilePictureUrl })
            .eq("email", targetEmail)
            .select("id, email, fullName, phone, civil_status, profilePicture");

        if (updateError) {
            return NextResponse.json(
                { success: false, error: updateError.message },
                { status: 500 }
            );
        }

        return NextResponse.json(
            { success: true, data: { profilePictureUrl, userInfo: updateData[0] } },
            { status: 200 }
        );
    } catch (error) {
        console.log("Upload error:", error);
        return NextResponse.json(
            { success: false, error: error instanceof Error ? error.message : "An unexpected error occurred" },
            { status: 500 }
        );
    }
}
