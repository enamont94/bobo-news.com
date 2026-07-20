import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CategoryPageView } from "@/components/category/category-page-view";
import { Container } from "@/components/ui/container";
import { OFFICIAL_CATEGORIES, getCategoryBySlug } from "@/config/categories";
import type { CategorySlug } from "@/lib/types";
import { getArticlesByCategory } from "@/services/articles.service";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    return {};
  }

  return {
    title: `${category.label} - Bobo News`,
    description: category.description,
    openGraph: {
      title: `${category.label} - Bobo News`,
      description: category.description,
    },
  };
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateStaticParams() {
  return OFFICIAL_CATEGORIES.map((category) => ({ slug: category.slug }));
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategoryBySlug(slug);

  if (!category) {
    notFound();
  }

  const articles = await getArticlesByCategory(slug as CategorySlug);

  return (
    <Container className="py-[var(--space-page-y)]">
      <CategoryPageView category={category} articles={articles} />
    </Container>
  );
}
