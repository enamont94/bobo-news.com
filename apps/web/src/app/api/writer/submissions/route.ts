import { writerProxy } from "@/lib/server/writer-api";

export async function GET() {
  return writerProxy("/writer-submissions", { query: true });
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>;
  return writerProxy("/writer-submissions", { method: "POST", body: { title: body.title ?? "", category: body.category ?? "france" } });
}
