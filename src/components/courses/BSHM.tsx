"use client";

import imgSrc from "@/config/img_src.json";
import CourseDetailLayout from "./CourseDetailLayout";

export default function DetailedPrograms() {
  return (
    <CourseDetailLayout
      programName="Bachelor of Science in Hospitality Management"
      heroImage={imgSrc.hm}
      overviewText="Bachelor of Science in Hospitality Management provides comprehensive education in the principles and practices of the hospitality industry. Students will learn about hotel operations, food and beverage management, event planning, and customer service."
    />
  );
}
