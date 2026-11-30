"use client";

import imgSrc from "@/config/img_src.json";
import CourseDetailLayout from "./CourseDetailLayout";

export default function DetailedPrograms() {
  return (
    <CourseDetailLayout
      programName="Bachelor of Science in Business Administration - Human Resource Management"
      heroImage={imgSrc.hrm}
      overviewText="The Bachelor of Science in Business Administration - Human Resource Management program provides comprehensive knowledge and skills in managing organizational human capital. Students will learn about recruitment, training, performance management, and employee relations."
    />
  );
}
