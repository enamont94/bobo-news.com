import { NextResponse } from "next/server";
import { getOfficeData } from "@/services/office.service";

export const dynamic = "force-dynamic";

export async function GET() {
  return NextResponse.json(await getOfficeData(), { headers: { "cache-control": "no-store" } });
}
