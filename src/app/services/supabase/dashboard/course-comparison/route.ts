import { NextRequest, NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase-server";
import { supportedPrograms, getCourseAbbrev, normalizeProgram } from "@/lib/programs";
import { requireAdmin } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const adminAuth = await requireAdmin(req);
    if (!adminAuth.ok) return adminAuth.response;

    let body: { year?: string | null; course?: string | null } = {};
    try {
      body = (await req.json()) as typeof body;
    } catch { /* no body — treat as no filters */ }

    const year = body?.year ? String(body.year).trim() : "";
    const course = body?.course ? String(body.course).trim() : "";

    const { data: applicationData } = await supabaseServer
      .from("form")
      .select("program, created_at, form_status");

    let alumniRes = await supabaseServer
      .from("alumni_profiles")
      .select("programs, graduation_year, created_at")
      .is("deleted_at", null);

    if (
      alumniRes.error &&
      (alumniRes.error.code === "42703" ||
        alumniRes.error.code === "PGRST204" ||
        /column .* does not exist/i.test(alumniRes.error.message))
    ) {
      alumniRes = await supabaseServer
        .from("alumni_profiles")
        .select("programs, graduation_year, created_at");
    }
    const alumniData = alumniRes.data;

    const matchesYear = (rawYear?: string | null) => {
      if (!year) return true;
      const val = String(rawYear ?? "").trim();
      if (!val) return false;
      return val === year || year.includes(val) || val.includes(year);
    };

    const courseMap: Record<string, { applications: number; alumni: number; lastUpdated?: string }> = {};

    supportedPrograms.forEach((courseName) => {
      courseMap[courseName] = { applications: 0, alumni: 0, lastUpdated: undefined };
    });

    const matchesCourse = (program?: string | null) => {
      if (!course) return true;
      return normalizeProgram(program) === normalizeProgram(course);
    };

    if (applicationData) {
      applicationData.forEach((app: { program?: string | null; created_at?: string; form_status?: string | null }) => {
        const status = String(app.form_status ?? "").toLowerCase().trim();
        if (status === "delete" || status === "draft") return;

        if (year && app.created_at) {
          const appYear = String(new Date(app.created_at).getFullYear());
          if (!matchesYear(appYear)) return;
        }
        const courseName = normalizeProgram(app.program);
        if (!courseName || !matchesCourse(app.program)) {
          return;
        }

        const row = courseMap[courseName];
        row.applications += 1;
        if (app.created_at) {
          const appDate = new Date(app.created_at).toISOString();
          if (!row.lastUpdated || appDate > row.lastUpdated) {
            row.lastUpdated = appDate;
          }
        }
      });
    }

    if (alumniData) {
      alumniData.forEach((alumni: { programs?: string[] | null; graduation_year?: string | null; created_at?: string }) => {
        if (!Array.isArray(alumni.programs)) {
          return;
        }

        if (year && alumni.graduation_year && !matchesYear(alumni.graduation_year)) {
          return;
        }

        alumni.programs.forEach((program: string) => {
          const courseName = normalizeProgram(program);
          if (!courseName || !matchesCourse(program)) {
            return;
          }

          const row = courseMap[courseName];
          row.alumni += 1;
          if (alumni.created_at) {
            const alumniDate = new Date(alumni.created_at).toISOString();
            if (!row.lastUpdated || alumniDate > row.lastUpdated) {
              row.lastUpdated = alumniDate;
            }
          }
        });
      });
    }

    const courseComparison = supportedPrograms.map((courseName) => {
      const data = courseMap[courseName];
      return {
        course: courseName,
        courseAbbrev: getCourseAbbrev(courseName),
        applications: data.applications,
        alumni: data.alumni,
        lastUpdated: data.lastUpdated ?? null,
      };
    });

    return NextResponse.json(
      {
        success: true,
        data: courseComparison,
      },
      { status: 200 }
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error";
    console.error("Error:", message);
    return NextResponse.json(
      { success: false, error: message },
      { status: 500 }
    );
  }
}