import { loadSharePhoto, renderShareCard } from "@/lib/share-card";

/** Aperçu de la carte de partage avant publication (réservé à l'administration). */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const title = (searchParams.get("title") ?? "").slice(0, 200) || "Titre";
  const kicker = (searchParams.get("kicker") ?? "").slice(0, 60) || "Bobo News";
  const label = searchParams.get("label") === "podcast" ? "Podcast" : undefined;
  const response = await renderShareCard({ title, kicker, label, photo: await loadSharePhoto(searchParams.get("photo")) });
  response.headers.set("Cache-Control", "private, no-store");
  return response;
}
