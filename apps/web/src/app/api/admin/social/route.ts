import { NextResponse } from "next/server";
import { getAdminSocialAccounts } from "@/services/social.service";

export const dynamic = "force-dynamic";

export async function GET() {
  const result = await getAdminSocialAccounts();
  return NextResponse.json({ ok: !result.error, ...result }, { status: result.error ? 502 : 200 });
}
