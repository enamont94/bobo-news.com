"use client";

import { motion } from "framer-motion";
import type { ReactNode } from "react";

type MotionProps = {
  children: ReactNode;
  className?: string;
  id?: string;
};

const viewport = { once: true, margin: "-80px" };
const transition = { duration: 0.55, ease: "easeOut" as const };

export function MotionSection({ children, className, id }: MotionProps) {
  return (
    <motion.section
      className={className}
      id={id}
      initial={{ opacity: 0, y: 18 }}
      transition={transition}
      viewport={viewport}
      whileInView={{ opacity: 1, y: 0 }}
    >
      {children}
    </motion.section>
  );
}
