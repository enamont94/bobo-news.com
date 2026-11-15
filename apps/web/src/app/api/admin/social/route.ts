import { NextResponse } from "next/server";
import { getAdminSocialData } from "@/services/social.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await getAdminSocialData();
  return NextResponse.json({ ok: !result.error, ...result }, { status: result.error ? 502 : 200 });
}
