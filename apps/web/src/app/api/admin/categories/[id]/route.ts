import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { callWorkerAdmin } from "@/lib/worker-admin";

/** Réglages d'une catégorie : objectif quotidien, ordre, statut, sous-catégories, règles. */
export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await request.text();
  const result = await callWorkerAdmin(`/admin/categories/${encodeURIComponent(id)}`, { method: "PATCH", body });
  if (result.ok) revalidatePath("/admin/categories");
  return NextResponse.json(result.data, { status: result.status });
}
