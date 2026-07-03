import { NextResponse } from "next/server";
import { publishEditorialDraft } from "@/services/editorial-admin.service";

export async function POST(request: Request) {
  if (!process.env.ADMIN_SECRET) {
    return NextResponse.json(
      {
        ok: false,
        error: "ADMIN_SECRET absent sur le serveur.",
      },
      { status: 500 },
    );
  }

  const body = await readJson(request);
  const result = await publishEditorialDraft({
    id: body?.id,
    slug: typeof body?.slug === "string" ? body.slug : undefined,
  });

  return NextResponse.json(
    result.ok
      ? result
      : {
          ok: false,
          error: result.message,
        },
    { status: result.ok ? 200 : 400 },
  );
}

async function readJson(request: Request) {
  try {
    return (await request.json()) as { id?: string | number; slug?: string } | undefined;
  } catch {
    return undefined;
  }
}
