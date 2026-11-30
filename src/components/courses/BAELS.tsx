"use client";

import imgSrc from "@/config/img_src.json";
import CourseDetailLayout from "./CourseDetailLayout";

export default function DetailedPrograms() {
  return (
    <CourseDetailLayout
      programName="Bachelor of Arts in English Language Studies"
      heroImage={imgSrc.art}
      overviewText="Bachelor of Arts in English Language Studies develops strong communication, research, language analysis, and professional writing skills for careers in education, communication, business, media, and related fields."
    />
  );
}
