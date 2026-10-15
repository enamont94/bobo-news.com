import { NextResponse } from "next/server";
import { adSlots } from "@/data/ad-slots";
import { uploadAdminAdMedia } from "@/services/ads.service";
import type { AdSlotName } from "@/lib/types";

const MAX_BYTES = 2 * 1024 * 1024;
const ACCEPTED_TYPES = new Set(["image/jpeg", "image/png", "image/webp", "image/gif"]);

export async function POST(request: Request, { params }: { params: Promise<{ slot: string }> }) {
  const { slot } = await params;

  if (!(slot in adSlots)) {
    return NextResponse.json({ ok: false, error: "Emplacement inconnu." }, { status: 400 });
  }

  const form = await request.formData().catch(() => undefined);
  const file = form?.get("file");

  if (!(file instanceof Blob) || !ACCEPTED_TYPES.has(file.type)) {
    return NextResponse.json({ ok: false, error: "Formats acceptes : JPG, PNG, WEBP ou GIF." }, { status: 415 });
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json({ ok: false, error: "L'image ne doit pas depasser 2 Mo." }, { status: 413 });
  }

  const result = await uploadAdminAdMedia(slot as AdSlotName, file);
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
