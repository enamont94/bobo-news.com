import ReactMarkdown, { type Components } from "react-markdown";
import remarkBreaks from "remark-breaks";
import remarkGfm from "remark-gfm";
import rehypeSanitize from "rehype-sanitize";
import { isSafeUrl } from "@/lib/markdown";

export function ArticleMarkdown({ content }: { content: string }) {
  return <ReactMarkdown remarkPlugins={[remarkGfm, remarkBreaks]} rehypePlugins={[rehypeSanitize]} components={components}>{content}</ReactMarkdown>;
}

const components: Components = {
  h1: ({ children }) => <h2 id={headingId(children)}>{children}</h2>,
  h2: ({ children }) => <h2 id={headingId(children)}>{children}</h2>,
  h3: ({ children }) => <h3 id={headingId(children)}>{children}</h3>,
  h4: ({ children }) => <h4 id={headingId(children)}>{children}</h4>,
  a: ({ href, children }) => href && isSafeUrl(href) ? <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel={href.startsWith("http") ? "noreferrer noopener" : undefined}>{children}</a> : <>{children}</>,
  img: MarkdownImage,
  table: ({ children }) => <div className="article-markdown-table"><table>{children}</table></div>,
  blockquote: ({ children }) => <blockquote className="article-markdown-callout">{children}</blockquote>,
  hr: () => <hr className="article-markdown-rule" />,
};

function MarkdownImage({ src, alt, title }: { src?: string | Blob; alt?: string; title?: string }) {
  if (typeof src !== "string" || !isSafeUrl(src)) return null;
  return <figure className="article-markdown-image">
    {/* eslint-disable-next-line @next/next/no-img-element */}
    <img src={src} alt={alt || "Illustration de l’article"} width={1200} height={675} loading="lazy" decoding="async" />
    <figcaption>{title || alt}</figcaption>
  </figure>;
}

function headingId(children: React.ReactNode) {
  const value = flattenText(children).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return value || undefined;
}

function flattenText(value: React.ReactNode): string {
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (Array.isArray(value)) return value.map(flattenText).join(" ");
  if (value && typeof value === "object" && "props" in value) return flattenText((value as { props?: { children?: React.ReactNode } }).props?.children);
  return "";
}
