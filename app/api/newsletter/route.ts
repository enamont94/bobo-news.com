import { NextResponse } from "next/server";

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { email?: unknown };
    const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
    const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);

    if (!email) {
      return NextResponse.json({ message: "Indiquez votre adresse email pour vous inscrire." }, { status: 400 });
    }

    if (!isValidEmail) {
      return NextResponse.json({ message: "Entrez une adresse email valide." }, { status: 400 });
    }

    return NextResponse.json({
      message: "Inscription confirmee. Vous recevrez le prochain brief.",
    });
  } catch {
    return NextResponse.json({ message: "Inscription impossible pour le moment." }, { status: 400 });
  }
}
