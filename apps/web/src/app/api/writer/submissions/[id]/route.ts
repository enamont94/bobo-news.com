import { writerProxy } from "@/lib/server/writer-api";

type Context = { params: Promise<{ id: string }> };

export async function GET(_request: Request, { params }: Context) {
  const { id } = await params;
  return writerProxy(`/writer-submissions/${encodeURIComponent(id)}`, { query: true });
}

export async function PATCH(request: Request, { params }: Context) {
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  const allowed = ["title", "excerpt", "content", "category", "imageCredit", "imageAlt", "videoLink", "removeVideo", "removeImage"];
  return writerProxy(`/writer-submissions/${encodeURIComponent(id)}`, { method: "PATCH", body: Object.fromEntries(Object.entries(body).filter(([key]) => allowed.includes(key))) });
}

export async function DELETE(_request: Request, { params }: Context) {
  const { id } = await params;
  return writerProxy(`/writer-submissions/${encodeURIComponent(id)}`, { method: "DELETE", query: true });
}
