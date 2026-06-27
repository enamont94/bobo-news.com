import { NextResponse } from "next/server";

async function readEmail(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";

  if (contentType.includes("application/json")) {
    const body = (await request.json()) as { email?: unknown };
    return typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  }

  const formData = await request.formData();
  const email = formData.get("email");
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

export async function POST(request: Request) {
  try {
    const email = await readEmail(request);
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!email) {
      return NextResponse.json({ message: "Indiquez votre adresse email pour vous inscrire." }, { status: 400 });
    }

    if (!isValidEmail) {
      return NextResponse.json({ message: "Entrez une adresse email valide." }, { status: 400 });
    }

    return NextResponse.json({
      message: "Inscription confirmée. Vous recevrez le prochain brief.",
    });
  } catch {
    return NextResponse.json({ message: "Inscription impossible pour le moment." }, { status: 400 });
  }
}
