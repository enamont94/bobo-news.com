"use client";

import { useEffect, useMemo, useState } from "react";

type Props = { sections: string[] };

function sectionId(value: string) {
  if (value === "À retenir") return "section-a-retenir";
  return value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

export function ArticleReadingRail({ sections }: Props) {
  const items = useMemo(() => [...new Map(sections.map((section) => [sectionId(section), section])).entries()].filter(([id]) => Boolean(id)), [sections]);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!items.length) return;
    const headings = items.map(([id]) => document.getElementById(id)).filter((heading): heading is HTMLElement => Boolean(heading));
    if (!headings.length) return;
    const update = () => {
      const threshold = Math.min(window.innerHeight * 0.35, 260);
      const active = [...headings].reverse().find((heading) => heading.getBoundingClientRect().top <= threshold) ?? headings[0];
      setActiveId(active.id);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => window.removeEventListener("scroll", update);
  }, [items]);

  if (!items.length) return null;

  const links = items.map(([id, section]) => <li key={id}>
    <a href={`#${id}`} aria-current={activeId === id ? "location" : undefined}>{section}</a>
  </li>);

  return <aside className="article-rail" aria-label="Repères de lecture">
    <div className="article-rail__desktop">
      <p className="article-rail__label">Dans cet article</p>
      <nav aria-label="Sommaire de l’article"><ol className="article-rail__toc-list">{links}</ol></nav>
    </div>
    <details className="article-rail__compact">
      <summary>Sommaire <span aria-hidden="true">{items.length} sections</span></summary>
      <nav aria-label="Sommaire mobile de l’article"><ol className="article-rail__toc-list">{links}</ol></nav>
    </details>
  </aside>;
}
