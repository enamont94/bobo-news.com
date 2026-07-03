import { Container } from "@/components/ui/container";

export default function PublicLoading() {
  return (
    <Container className="py-[var(--space-page-y)]">
      <div className="space-y-4" aria-busy="true">
        <div className="h-6 w-32 bg-neutral-100" />
        <div className="h-10 max-w-2xl bg-neutral-100" />
        <div className="h-32 w-full bg-neutral-100" />
      </div>
    </Container>
  );
}
