"use client";

import { motion } from "framer-motion";

export function TrendingTopics({ topics }: { topics: { label: string; count: number }[] }) {
  if (topics.length === 0) return null;

  return (
    <section className="flex flex-wrap items-center gap-3 border-b border-[#E5E7EB] py-5" aria-label="Sujets tendance">
      <span className="mr-2 text-xs font-black uppercase tracking-[0.22em] text-[#6B7280]">Trending topics</span>
      {topics.map((topic, index) => (
        <motion.a
          className="border border-[#E5E7EB] bg-white px-3 py-2 text-sm font-black text-[#111827] transition hover:border-[#D97706] hover:text-[#92400E] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D97706]"
          href={`#${topic.label.slice(1).toLowerCase()}`}
          key={topic.label}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: index * 0.035 }}
        >
          {topic.label}
        </motion.a>
      ))}
    </section>
  );
}
