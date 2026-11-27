"use client";
import { motion, useReducedMotion, Variants } from "framer-motion";
import { ReactNode } from "react";

type StaggerItemProps = { children: ReactNode; className?: string };

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 14 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: "spring", stiffness: 360, damping: 30, mass: 0.75 },
  },
};

export default function StaggerItem({
  children,
  className = "",
}: StaggerItemProps) {
  const reduced = useReducedMotion();

  if (reduced) return <div className={className}>{children}</div>;

  return (
    <motion.div className={className} variants={itemVariants}>
      {children}
    </motion.div>
  );
}
