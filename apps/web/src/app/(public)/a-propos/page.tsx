import { buildPageMetadata } from "@/lib/page-metadata";
import { Container } from "@/components/ui/container";

export const metadata = buildPageMetadata({ title: "À propos", description: "La mission, la méthode et les engagements éditoriaux de Bobo News.", path: "/a-propos", kicker: "La rédaction" });

export default function AboutPage() {
  return (
    <Container className="py-12 md:py-20">
      <div className="mx-auto max-w-3xl prose prose-neutral">
        <h1 className="text-3xl font-bold md:text-4xl">À propos de nous</h1>
        <p className="mt-6 text-lg text-neutral-700">
          Bobo News est le média pour tous. Nous proposons une actualité essentielle, fiable et indépendante.
        </p>
      </div>
    </Container>
  );
}
