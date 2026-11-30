"use client";

import imgSrc from "@/config/img_src.json";
import CourseDetailLayout from "./CourseDetailLayout";

export default function DetailedPrograms() {
  return (
    <CourseDetailLayout
      programName="Bachelor of Science in Business Administration - Marketing Management"
      heroImage={imgSrc.mm}
      overviewText="The Bachelor of Science in Business Administration - Marketing Management provides comprehensive knowledge and skills in marketing strategy, brand management, market research, and consumer behavior. Students will learn how to develop effective marketing campaigns and drive business growth through strategic planning."
    />
  );
}
