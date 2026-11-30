"use client";
import { motion, useReducedMotion, Variants } from "framer-motion";
import { ReactNode } from "react";

type StaggerContainerProps = { children: ReactNode; className?: string };

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.055, delayChildren: 0.04 },
  },
};

export default function StaggerContainer({
  children,
  className = "",
}: StaggerContainerProps) {
  const reduced = useReducedMotion();

  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div
      className={className}
      variants={containerVariants}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: "-40px" }}
    >
      {children}
    </motion.div>
  );
}
