import { NextResponse } from "next/server";
import { callWorker } from "@/lib/server/worker-api";

export async function PATCH(request: Request, props: { params: Promise<{ id: string }> }) {
  try {
    const params = await props.params;
    const { url } = await request.json();
    if (!url) return NextResponse.json({ error: "URL requise" }, { status: 400 });

    const patchResult = await callWorker(`/articles/${params.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        imageUrl: url,
        imageSource: "manuel",
        imageKind: "specific",
      }),
    });

    if (!patchResult.ok) {
      return NextResponse.json({ error: "Erreur Worker" }, { status: 500 });
    }

    return NextResponse.json({ success: true, url });
  } catch (err) {
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 });
  }
}
