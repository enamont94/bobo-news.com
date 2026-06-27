"use client";

import { motion } from "framer-motion";
import { TrendingUp } from "lucide-react";

export function TrendingTopics({ topics }: { topics: { label: string; count: number }[] }) {
  if (topics.length === 0) return null;

  return (
    <section className="flex flex-wrap items-center gap-2.5" aria-label="Sujets tendance">
      <div className="flex items-center gap-1.5 text-[11px] font-[800] uppercase tracking-[0.22em] text-[#94A3B8]">
        <TrendingUp size={13} />
        Trending
      </div>
      <div className="flex flex-wrap gap-2">
        {topics.map((topic, i) => (
          <motion.a
            key={topic.label}
            href={`#${topic.label.slice(1).toLowerCase()}`}
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.25, delay: i * 0.04 }}
            className="group flex items-center gap-1.5 rounded-full border border-[#E5E7EB] bg-white px-3 py-1.5 text-[12px] font-[600] text-[#475569] shadow-[0_1px_4px_rgba(15,23,42,.04)] transition hover:border-[#2563EB] hover:bg-[#EFF6FF] hover:text-[#2563EB] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2563EB]"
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
