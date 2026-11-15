import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { callWorkerAdmin } from "@/lib/worker-admin";
import { SOCIAL_ACCOUNTS_TAG } from "@/services/social.service";

export async function PUT(request: Request, { params }: { params: Promise<{ platform: string }> }) {
  const { platform } = await params;
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Requête invalide." }, { status: 400 });
  const result = await callWorkerAdmin(`/admin/social/accounts/${encodeURIComponent(platform)}`, { method: "PUT", body: JSON.stringify(body) });
  if (result.ok) {
    // Les icônes du site (pied de page, menu, articles) se mettent à jour tout de suite.
    revalidateTag(SOCIAL_ACCOUNTS_TAG, { expire: 0 });
    revalidatePath("/", "layout");
  }
  return NextResponse.json(result.data, { status: result.status });
}
