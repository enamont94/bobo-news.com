import { NextResponse } from "next/server";
import { WRITER_SESSION_COOKIE } from "@/lib/writer-session";

export async function POST(request: Request) {
  const response = NextResponse.redirect(new URL("/admin-login?role=redacteur", request.url), 303);
  response.cookies.set(WRITER_SESSION_COOKIE, "", { path: "/", maxAge: 0 });
  return response;
}
