import { notFound } from "next/navigation";
import { CategoryPageView } from "@/components/category/category-page-view";
import { Container } from "@/components/ui/container";
import { categories, getCategory } from "@/data/mock-categories";
import type { CategorySlug } from "@/lib/types";
import { getArticlesByCategory } from "@/services/articles.service";

export function generateStaticParams() {
  return categories.map((category) => ({ slug: category.slug }));
}

export default async function RootCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategory(slug);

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
