import { Container } from "@/components/ui/container";

export const metadata = {
  title: "Contact - Bobo News",
};

export default function ContactPage() {
  return (
    <Container className="py-12 md:py-20">
      <div className="mx-auto max-w-3xl prose prose-neutral">
        <h1 className="text-3xl font-bold md:text-4xl">Contactez-nous</h1>
        <p className="mt-6 text-lg text-neutral-700">
          Pour toute demande, veuillez nous contacter à l'adresse email suivante : contact@bobo-news.com.
        </p>
      </div>
    </Container>
  );
}
