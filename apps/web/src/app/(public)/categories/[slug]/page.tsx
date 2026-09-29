import { notFound, permanentRedirect } from "next/navigation";
import { getCategoryBySlug } from "@/config/categories";

export default async function CategoryAlias({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (!getCategoryBySlug(slug)) notFound();
  permanentRedirect(`/${slug}`);
}
