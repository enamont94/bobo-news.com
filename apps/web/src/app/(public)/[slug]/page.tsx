import { buildPageMetadata } from "@/lib/page-metadata";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CategoryPageView } from "@/components/category/category-page-view";
import { Container } from "@/components/ui/container";
import { categories, getCategory } from "@/data/mock-categories";
import type { CategorySlug } from "@/lib/types";
import { getArticlesByCategory } from "@/services/articles.service";

export async function generateMetadata({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const { page } = await searchParams;
  const category = getCategory(slug);

  if (!category) {
    return {};
  }

  return buildPageMetadata({
    title: `Actualité ${category.label}`,
    description: category.description,
    path: `/${category.slug}${page && Number(page) > 1 ? `?page=${encodeURIComponent(page)}` : ""}`,
    kicker: category.label,
  });
}

export const dynamic = "force-dynamic";
export const revalidate = 0;

export function generateStaticParams() {
  return categories.map((category) => ({ slug: category.slug }));
}

export default async function RootCategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ page?: string }> }) {
  const { slug } = await params;
  const { page: rawPage } = await searchParams;
  const category = getCategory(slug);

  if (!category) {
    notFound();
  }

  const articles = await getArticlesByCategory(slug as CategorySlug);
  const pageSize = 20;
  const requestedPage = Number(rawPage ?? "1");
  const requestedSafePage = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const totalPages = Math.max(1, Math.ceil(articles.length / pageSize));
  const page = Math.min(requestedSafePage, totalPages);
  const visibleArticles = articles.slice((page - 1) * pageSize, page * pageSize);

  return (
    <Container className="py-[var(--space-page-y)]">
      <CategoryPageView category={category} articles={visibleArticles} />
      {totalPages > 1 ? <nav aria-label="Pagination des articles" className="mt-10 flex items-center justify-center gap-4 text-sm">
        {page > 1 ? <Link className="border border-neutral-300 px-4 py-2" href={`/${slug}?page=${page - 1}`}>Précédent</Link> : null}
        <span>Page {page} sur {totalPages}</span>
        {page < totalPages ? <Link className="border border-neutral-300 px-4 py-2" href={`/${slug}?page=${page + 1}`}>Suivant</Link> : null}
      </nav> : null}
    </Container>
  );
}
