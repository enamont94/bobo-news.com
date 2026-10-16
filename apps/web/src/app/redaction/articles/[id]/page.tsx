import { ArticleEditor } from "@/components/redaction/article-editor";

export default async function RedactionArticlePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ArticleEditor id={id} />;
}
