import { Container } from "@/components/ui/container";

export const metadata = {
  title: "Politique de confidentialité - Bobo News",
};

export default function PolitiqueConfidentialitePage() {
  return (
    <Container className="py-12 md:py-20">
      <div className="mx-auto max-w-3xl prose prose-neutral">
        <h1 className="text-3xl font-bold md:text-4xl">Politique de confidentialité</h1>
        <p className="mt-6 text-lg text-neutral-700">
          Votre vie privée est importante pour nous. Cette page décrit la politique de confidentialité de Bobo News.
        </p>
      </div>
    </Container>
  );
}
