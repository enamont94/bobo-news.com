import { Container } from "@/components/ui/container";

export const metadata = {
  title: "Mentions légales - Bobo News",
};

export default function MentionsLegalesPage() {
  return (
    <Container className="py-12 md:py-20">
      <div className="mx-auto max-w-3xl prose prose-neutral">
        <h1 className="text-3xl font-bold md:text-4xl">Mentions légales</h1>
        <p className="mt-6 text-lg text-neutral-700">
          Les présentes mentions légales fixent les modalités d&apos;utilisation du service web Bobo News.
        </p>
      </div>
    </Container>
  );
}
