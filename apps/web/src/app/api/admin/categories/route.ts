import { NextResponse } from "next/server";
import { getCategoriesDashboard } from "@/services/categories-admin.service";

/** Tableau de bord des catégories (statistiques recalculées avec ?refresh=1). */
export async function GET(request: Request) {
  const refresh = new URL(request.url).searchParams.get("refresh") === "1";
  const data = await getCategoriesDashboard(refresh);
  return NextResponse.json(data, { status: data.ok ? 200 : 502 });
}
