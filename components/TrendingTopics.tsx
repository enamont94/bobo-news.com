"use client";

import { motion } from "framer-motion";
import { TrendingUp } from "lucide-react";

export function TrendingTopics({ topics }: { topics: { label: string; count: number }[] }) {
  if (topics.length === 0) return null;

  return (
    <section
      className="flex flex-wrap items-center gap-x-4 gap-y-2.5 border-y border-[#E5E7EB] py-4"
      aria-label="Sujets tendance"
    >
      {/* Label */}
      <div className="flex shrink-0 items-center gap-1.5">
        <div className="flex h-[22px] w-[22px] items-center justify-center rounded-md bg-[#DC2626]">
          <TrendingUp size={12} className="text-white" />
        </div>
        <span className="text-[10px] font-[800] uppercase tracking-[0.26em] text-[#94A3B8]">Tendances</span>
      </div>

      {/* Separator */}
      <div className="h-4 w-px bg-[#E5E7EB]" />

      {/* Topics */}
      <div className="flex flex-wrap gap-2">
        {topics.slice(0, 10).map((topic, i) => (
          <motion.a
            key={topic.label}
            href={`#${topic.label.replace(/^#/, "").toLowerCase()}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2, delay: i * 0.03 }}
            className="group flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-[600] text-[#475569] shadow-[0_1px_3px_rgba(15,23,42,.04)] transition-all hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] hover:shadow-[0_2px_8px_rgba(37,99,235,.12)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
          >
            <span>{topic.label}</span>
            {topic.count > 1 && (
              <span className="rounded-full bg-[#F1F5F9] px-1.5 py-0.5 text-[10px] font-[700] text-[#94A3B8] transition-colors group-hover:bg-[#DBEAFE] group-hover:text-[#2563EB]">
                {topic.count}
              </span>
            )}
          </motion.a>
        ))}
      </div>
    </section>
  );
}
