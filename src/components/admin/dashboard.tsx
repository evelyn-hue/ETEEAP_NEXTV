"use client";

import { animate, motion, useMotionValue, useTransform } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import {
  FiCheckCircle,
  FiClock,
  FiFileText,
  FiUsers,
} from "react-icons/fi";

import StaggerContainer from "@/components/shared/StaggerContainer";
import StaggerItem from "@/components/shared/StaggerItem";
import Reveal from "@/components/shared/Reveal";
import Skeleton from "@/components/shared/Skeleton";
import Combobox from "@/components/shared/Combobox";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

const PIE_COLORS = [
  "#2563eb",
  "#16a34a",
  "#f59e0b",
  "#8b5cf6",
  "#ec4899",
  "#06b6d4",
  "#ef4444",
  "#64748b",
];

import Fetch_to from "@/utilities/Fetch_to";
import { supportedPrograms, getCourseAbbrev } from "@/lib/programs";

type Statistics = {
  totalApplications: number;
  pendingReview: number;
  approved: number;
  pendingAlumni: number;
  verifiedAlumni: number;
  totalAlumni: number;
};

type CourseData = {
  course: string;
  courseAbbrev?: string;
  applications: number;
  alumni: number;
  lastUpdated?: string | null;
};

type EnrollmentData = {
  year: string;
  enrollment: number;
  alumni: number;
};

type Activity = {
  id: number;
  user: string;
  actions: string;
  details: string;
  created_at: string;
};

function getActionColor(action: string): string {
  const a = action.toLowerCase();
  if (a.includes("verified") || a.includes("verify") || a.includes("accepted") || a.includes("approve")) return "text-green-600";
  if (a.includes("rejected") || a.includes("reject") || a.includes("deleted") || a.includes("delete")) return "text-red-600";
  if (a.includes("under review") || a.includes("pending") || a.includes("draft")) return "text-amber-600";
  if (a.includes("login") || a.includes("logout")) return "text-slate-500";
  return "text-blue-600";
}

export default function Dashboard() {
  const [statistics, setStatistics] = useState<Statistics>({
    totalApplications: 0,
    pendingReview: 0,
    approved: 0,
    pendingAlumni: 0,
    verifiedAlumni: 0,
    totalAlumni: 0,
  });

  const [courseData, setCourseData] = useState<CourseData[]>([]);
  const [enrollmentData, setEnrollmentData] = useState<EnrollmentData[]>([]);
  const [employmentAnalytics, setEmploymentAnalytics] = useState<{
    employmentStatus: Array<{ name: string; count: number }>;
    industryDistribution: Array<{ name: string; count: number }>;
    businessOwnersByIndustry: Array<{ name: string; count: number }>;
    totalBusinessOwners: number;
  }>({
    employmentStatus: [],
    industryDistribution: [],
    businessOwnersByIndustry: [],
    totalBusinessOwners: 0,
  });
  const [analyticsTab, setAnalyticsTab] = useState<"employment" | "industry" | "business">("employment");
  const [activities, setActivities] = useState<Activity[]>([]);

  const [loading, setLoading] = useState(true);
  const [courseFilter, setCourseFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);

      try {
        const filterPayload = { year: yearFilter || undefined, course: courseFilter || undefined };
        const [statsRes, courseRes, enrollRes, employmentRes, activityRes] =
          await Promise.all([
            Fetch_to("/services/supabase/dashboard/statistics", filterPayload),
            Fetch_to("/services/supabase/dashboard/course-comparison", filterPayload),
            Fetch_to("/services/supabase/dashboard/enrollment-trend", filterPayload),
            Fetch_to("/services/supabase/dashboard/employment-analytics", filterPayload),
            Fetch_to("/services/supabase/activity_logs", {
              mode: "list",
              page: 1,
              limit: 10,
            }),
          ]);

        if (statsRes.success) {
          setStatistics(statsRes.data?.data || statsRes.data);
        }

        if (courseRes.success) {
          setCourseData(courseRes.data?.data || courseRes.data);
        }

        if (enrollRes.success) {
          setEnrollmentData(enrollRes.data?.data || enrollRes.data);
        }

        if (employmentRes.success) {
          const payload = employmentRes.data?.data || employmentRes.data;
          if (payload) setEmploymentAnalytics(payload);
        }

        if (activityRes.success) {
          const allActivities = activityRes.data?.message || activityRes.data || [];
          setActivities(
            Array.isArray(allActivities)
              ? allActivities
                  .filter((activity) => {
                    const userValue = String(activity.user ?? "").toLowerCase();
                    return userValue.includes("admin");
                  })
                  .slice(0, 5)
              : []
          );
        }
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, [courseFilter, yearFilter]);

  const yearOptions = useMemo(
    () =>
      Array.from(new Set(enrollmentData.map((item) => item.year)))
        .sort((a, b) => a.localeCompare(b)),
    [enrollmentData],
  );

  return (
    <main className="min-h-screen bg-section-warm">

      <div className="p-4 pt-16 sm:p-6 sm:pt-16 md:pt-6">

        {/* Page Header */}
        <div className="mb-6">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Overview</p>
          <h1 className="mt-1.5 text-2xl font-bold text-slate-900 font-display tracking-[-0.02em]">Dashboard</h1>
          <p className="mt-1 text-sm text-slate-600">Enrollment and Reports Overview</p>
        </div>

        {/* FILTERS */}
        <div className="mb-6 flex flex-wrap items-center gap-3">
          <div className="min-w-[260px] flex-1 sm:flex-initial">
            <Combobox
              label="Course filter"
              options={supportedPrograms.map((course) => ({
                value: course,
                label: `${getCourseAbbrev(course)} — ${course}`,
              }))}
              value={courseFilter}
              onChange={setCourseFilter}
              placeholder="All Courses"
              emptyOptionLabel="All Courses"
            />
          </div>

          <div className="min-w-[170px]">
            <Combobox
              label="Academic year filter"
              options={yearOptions}
              value={yearFilter}
              onChange={setYearFilter}
              placeholder="All Years"
              emptyOptionLabel="All Years"
            />
          </div>
        </div>

        {/* STATS */}
        {loading ? (
          <div className="mb-8 grid gap-5 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200/40 space-y-3">
                <Skeleton className="w-10 h-10 rounded-xl" />
                <Skeleton className="h-3 w-24" />
                <Skeleton className="h-7 w-16" />
              </div>
            ))}
          </div>
        ) : (
          <Reveal>
            <div className="mb-8 grid gap-5 grid-cols-1 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-5">
              <StatCard
                icon={<FiFileText />}
                label="Total Applicants"
                value={statistics.totalApplications}
                color="blue"
              />

              <StatCard
                icon={<FiClock />}
                label="Pending Review"
                value={statistics.pendingReview}
                color="yellow"
              />

              <StatCard
                icon={<FiCheckCircle />}
                label="Approved"
                value={statistics.approved}
                color="green"
              />

              <StatCard
                icon={<FiUsers />}
                label="Verified Alumni"
                value={statistics.verifiedAlumni}
                color="purple"
              />

              <StatCard
                icon={<FiUsers />}
                label="Total Alumni"
                value={statistics.totalAlumni}
                color="teal"
              />
            </div>
          </Reveal>
        )}

        {/* CHARTS */}
        {loading ? (
          <div className="mb-8 grid gap-6 lg:grid-cols-2">
            {[0, 1].map((idx) => (
              <div key={idx} className="rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200/30 space-y-4">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-6 w-44" />
                <Skeleton className="h-72 w-full rounded-lg" />
              </div>
            ))}
          </div>
        ) : (
          <div className="mb-8 grid gap-6 lg:grid-cols-2">

          {/* COURSE */}
          <div className="min-w-0 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200/30">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Analytics</p>
            <h2 className="text-lg font-bold text-slate-900 mt-1 mb-4">
              Applicants vs Alumni
            </h2>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={courseData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="course" tick={false} tickLine={false} height={8} />
                  <YAxis />
                  <Tooltip
                    content={({ active, payload }) => {
                      if (!active || !payload || payload.length === 0) return null;

                      const data = payload[0].payload as CourseData;
                      const formattedDate = data.lastUpdated
                        ? new Date(data.lastUpdated).toLocaleDateString()
                        : "No date";
                      const shortLabel = data.courseAbbrev || data.course;

                      return (
                        <div className="rounded-xl bg-white p-3 shadow-lg border border-slate-200">
                          <p className="font-semibold text-slate-900">{shortLabel}</p>
                          <p className="text-xs text-slate-600 tabular-nums">Last updated: {formattedDate}</p>
                          {payload.map((entry) => {
                            const label = String(entry.name ?? entry.dataKey ?? "");

                            return (
                              <p key={String(entry.dataKey)} className="text-sm text-slate-700 tabular-nums">
                                <span className="font-semibold">{label}:</span> {entry.value}
                              </p>
                            );
                          })}
                        </div>
                      );
                    }}
                  />
                  <Legend />
                  <Bar dataKey="applications" name="applicants" fill="#2563eb" />
                  <Bar dataKey="alumni" name="alumni" fill="#16a34a" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* ENROLLMENT */}
          <div className="min-w-0 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200/30">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Trends</p>
            <h2 className="text-lg font-bold text-slate-900 mt-1 mb-4">
              Enrollment Trend
            </h2>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={enrollmentData}>
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis dataKey="year" />
                  <YAxis />
                  <Tooltip />
                  <Legend />
                  <Line
                    type="monotone"
                    dataKey="enrollment"
                    stroke="#0f172a"
                  />
                  <Line
                    type="monotone"
                    dataKey="alumni"
                    stroke="#16a34a"
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
          </div>
        )}

        {/* EMPLOYMENT & INDUSTRY ANALYTICS */}
        {!loading && (
          <div className="mb-8 min-w-0 rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200/30">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Insights</p>
                <h2 className="text-lg font-bold text-slate-900 mt-1">
                  Applicant Employment &amp; Industry Analytics
                </h2>
              </div>
              <div className="flex flex-wrap gap-2" role="tablist" aria-label="Employment and industry analytics">
                {[
                  { id: "employment" as const, label: "Employment Status" },
                  { id: "industry" as const, label: "Industry Distribution" },
                  { id: "business" as const, label: `Business Owners (${employmentAnalytics.totalBusinessOwners})` },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={analyticsTab === tab.id}
                    onClick={() => setAnalyticsTab(tab.id)}
                    className={`min-h-10 rounded-xl px-3.5 py-1.5 text-xs font-semibold transition ${
                      analyticsTab === tab.id
                        ? "bg-blue-600 text-white shadow-xs"
                        : "bg-slate-100 text-slate-700 hover:bg-slate-200"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-80">
              {analyticsTab === "employment" ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={employmentAnalytics.employmentStatus}>
                    <CartesianGrid strokeDasharray="3 3" />
                    <XAxis dataKey="name" tick={false} tickLine={false} height={8} />
                    <YAxis allowDecimals={false} />
                    <Tooltip />
                    <Legend
                      content={() => (
                        <div className="flex items-center justify-center gap-6 pt-2 text-xs font-medium text-slate-700">
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-block h-3 w-3 rounded-xs bg-[#2563eb]" />
                            Employed
                          </span>
                          <span className="inline-flex items-center gap-1.5">
                            <span className="inline-block h-3 w-3 rounded-xs bg-[#16a34a]" />
                            Business Owners
                          </span>
                        </div>
                      )}
                    />
                    <Bar dataKey="count" name="Applicants">
                      {employmentAnalytics.employmentStatus.map((entry, idx) => (
                        <Cell
                          key={`${entry.name}-${idx}`}
                          fill={entry.name === "Business Owners" ? "#16a34a" : "#2563eb"}
                        />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              ) : (() => {
                const pieData =
                  analyticsTab === "industry"
                    ? employmentAnalytics.industryDistribution
                    : employmentAnalytics.businessOwnersByIndustry;

                if (pieData.length === 0) {
                  return (
                    <div className="flex h-full items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/50 text-sm text-slate-500">
                      {analyticsTab === "industry"
                        ? "No industry distribution data available."
                        : "No business owner data available."}
                    </div>
                  );
                }

                const totalPie = pieData.reduce((acc, item) => acc + item.count, 0);

                return (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={pieData}
                        dataKey="count"
                        nameKey="name"
                        cx="50%"
                        cy="46%"
                        outerRadius={88}
                      >
                        {pieData.map((entry, index) => (
                          <Cell
                            key={`${entry.name}-${index}`}
                            fill={PIE_COLORS[index % PIE_COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => {
                          const num = Number(value ?? 0);
                          const pct = totalPie > 0 ? Math.round((num / totalPie) * 100) : 0;
                          return [`${num} (${pct}%)`, String(name ?? "")];
                        }}
                      />
                      <Legend
                        formatter={(value) => {
                          const found = pieData.find((d) => d.name === value);
                          const count = found?.count ?? 0;
                          const pct = totalPie > 0 ? Math.round((count / totalPie) * 100) : 0;
                          return `${value}: ${count} (${pct}%)`;
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                );
              })()}
            </div>
          </div>
        )}

        {/* ACTIVITY TABLE */}
        <div className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200/30 overflow-hidden">

          <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-slate-100">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-600">Activity</p>
              <h2 className="text-lg font-bold text-slate-900 mt-0.5">Recent Activities</h2>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3 p-4 md:space-y-0">
              <Skeleton count={3} className="h-16 w-full rounded-xl md:h-12" />
            </div>
          ) : activities.length === 0 ? (
            <div className="p-5 text-sm text-slate-400 text-center py-12">No recent activities.</div>
          ) : (
            <>
              <StaggerContainer>
                {/* Mobile card view */}
                <div className="md:hidden space-y-2 p-4">
                  {activities.map((a) => (
                    <StaggerItem key={a.id}>
                      <div className="bg-slate-50 rounded-lg p-3">
                        <div className="flex items-center justify-between gap-2">
                          <span className={`font-semibold text-xs ${getActionColor(a.actions || "")}`}>{a.actions || "-"}</span>
                          <span className="text-xs text-slate-600 tabular-nums">{new Date(a.created_at).toLocaleString()}</span>
                        </div>
                        <p className="text-xs mt-1 text-slate-700 max-w-prose">{a.details || "-"}</p>
                        <p className="text-xs mt-1 text-slate-600">{a.user || "-"}</p>
                      </div>
                    </StaggerItem>
                  ))}
                </div>

                {/* Desktop table */}
                <div
                  className="hidden md:block table-scroll-region max-h-[28rem] overflow-y-auto"
                  tabIndex={0}
                  role="region"
                  aria-label="Recent activities table"
                >
                  <table className="w-full">
                    <caption className="sr-only">Recent system activities</caption>
                    <thead>
                      <tr className="sticky top-0 z-10 text-left text-xs font-semibold text-slate-600 uppercase tracking-wider bg-slate-50">
                        <th scope="col" className="px-5 py-3">User</th>
                        <th scope="col" className="px-5 py-3">Action</th>
                        <th scope="col" className="px-5 py-3">Details</th>
                        <th scope="col" className="px-5 py-3">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {activities.map((a) => (
                        <motion.tr
                          key={a.id}
                          variants={{
                            hidden: { opacity: 0, y: 16 },
                            visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: [0.25, 0.1, 0.25, 1] } },
                          }}
                          className="border-t border-slate-100 hover:bg-blue-50/40 transition-colors">
                            <td className="px-5 py-3.5 text-sm text-slate-800">{a.user}</td>
                            <td className={`px-5 py-3.5 text-sm font-medium ${getActionColor(a.actions || "")}`}>{a.actions}</td>
                            <td className="px-5 py-3.5 text-sm text-slate-600 max-w-prose">{a.details || "-"}</td>
                            <td className="px-5 py-3.5 text-sm text-slate-600 whitespace-nowrap tabular-nums">{new Date(a.created_at).toLocaleString()}</td>
                          </motion.tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </StaggerContainer>
            </>
          )}

        </div>
      </div>
    </main>
  );
}

/* SMALL COMPONENTS */
function AnimatedStat({ value }: { value: number }) {
  const count = useMotionValue(0);
  const rounded = useTransform(() => Math.round(count.get()));

  useEffect(() => {
    const controls = animate(count, value, { duration: 1, ease: [0.25, 0.1, 0.25, 1] });
    return controls.stop;
  }, [value]);

  return <motion.span>{rounded}</motion.span>;
}

type StatCardProps = {
  icon: React.ReactNode;
  label: string;
  value: number;
  color: "blue" | "yellow" | "green" | "purple" | "teal";
};

function StatCard({
  icon,
  label,
  value,
  color,
}: StatCardProps) {
  const accentColors: Record<"blue" | "yellow" | "green" | "purple" | "teal", { border: string; icon: string }> = {
    blue: { border: "border-t-blue-500", icon: "bg-blue-50 text-blue-600" },
    yellow: { border: "border-t-amber-500", icon: "bg-amber-50 text-amber-600" },
    green: { border: "border-t-green-500", icon: "bg-green-50 text-green-600" },
    purple: { border: "border-t-purple-500", icon: "bg-purple-50 text-purple-600" },
    teal: { border: "border-t-teal-500", icon: "bg-teal-50 text-teal-600" },
  };

  return (
    <motion.div
      className={`rounded-xl bg-white p-5 shadow-sm ring-1 ring-slate-200/30 border-t-4 ${accentColors[color].border}`}
      whileHover={{ y: -3, boxShadow: "0 8px 30px rgba(0,0,0,0.08)" }}
      transition={{ type: "spring", stiffness: 300, damping: 20 }}
    >
      <div className={`inline-flex items-center justify-center w-10 h-10 rounded-xl ${accentColors[color].icon}`}>
        {icon}
      </div>
      <p className="text-slate-600 text-xs font-medium mt-4 uppercase tracking-wider">{label}</p>
      <p className="text-2xl font-bold text-slate-900 mt-0.5 tabular-nums"><AnimatedStat value={value} /></p>
    </motion.div>
  );
}