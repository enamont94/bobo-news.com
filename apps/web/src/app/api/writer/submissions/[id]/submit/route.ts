import { writerProxy } from "@/lib/server/writer-api";

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return writerProxy(`/writer-submissions/${encodeURIComponent(id)}/submit`, { method: "POST", body: {} });
}
