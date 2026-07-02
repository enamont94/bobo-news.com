import { notFound } from "next/navigation";
import { CategoryPageView } from "@/components/category/category-page-view";
import { Container } from "@/components/ui/container";
import { categories, getCategory } from "@/data/mock-categories";
import { getArticlesByCategory } from "@/lib/product-rules";
import type { CategorySlug } from "@/lib/types";

export function generateStaticParams() {
  return categories.map((category) => ({ slug: category.slug }));
}

export default async function RootCategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const category = getCategory(slug);

  if (!category) {
    notFound();
  }

  const articles = getArticlesByCategory(slug as CategorySlug);

  return (
    <Container className="py-8">
      <CategoryPageView category={category} articles={articles} />
    </Container>
  );
}
