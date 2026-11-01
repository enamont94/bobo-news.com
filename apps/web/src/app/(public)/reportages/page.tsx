import { OriginalReportages } from "@/components/home/original-reportages";
import { Container } from "@/components/ui/container";
import { buildPageMetadata } from "@/lib/page-metadata";

export const metadata = buildPageMetadata({
  title: "Nos reportages et productions",
  description: "Les vidéos et productions de Bobo Productions : le travail des journalistes, reporters, JRI et réalisateurs, à découvrir sur BoboNews.",
  path: "/reportages",
});
export const revalidate = 3600;

export default function ReportagesPage() {
  return <Container className="py-8"><h1 className="text-3xl font-bold">Nos reportages vidéo</h1><OriginalReportages full /></Container>;
}
