import { NextResponse } from "next/server";
import { adSlots } from "@/data/ad-slots";
import { saveAdminAdSlot } from "@/services/ads.service";
import type { AdSlotConfig, AdSlotName } from "@/lib/types";

export async function PUT(request: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params;

  if (!(slot in adSlots)) {
    return NextResponse.json({ ok: false, error: "Emplacement inconnu." }, { status: 400 });
  }

  let body: Partial<AdSlotConfig>;
  try {
    body = (await request.json()) as Partial<AdSlotConfig>;
  } catch {
    return NextResponse.json({ ok: false, error: "JSON invalide." }, { status: 400 });
  }

  const result = await saveAdminAdSlot({ ...adSlots[slot as AdSlotName], ...body, slot: slot as AdSlotName });
  return NextResponse.json(result, { status: result.ok === false ? 502 : 200 });
}
