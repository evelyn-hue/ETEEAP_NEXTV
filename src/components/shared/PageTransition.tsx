"use client";
import { motion, useReducedMotion } from "framer-motion";
import { CSSProperties, ReactNode } from "react";

type PageTransitionProps = {
  children: ReactNode;
  className?: string;
  style?: CSSProperties;
};

export default function PageTransition({
  children,
  className = "",
  style,
}: PageTransitionProps) {
  const reduced = useReducedMotion();

  if (reduced) {
    return (
      <div className={className} style={style}>
        {children}
      </div>
    );
  }

  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      transition={{ type: "spring", stiffness: 360, damping: 32, mass: 0.8 }}
    >
      {children}
    </motion.div>
  );
}
