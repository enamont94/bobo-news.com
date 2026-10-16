import { cookies } from "next/headers";
import { WRITER_SESSION_COOKIE, verifyWriterSessionToken, writerSessionSecret, type WriterSession } from "@/lib/writer-session";

/** Rédacteur connecté (cookie vérifié), ou null. */
export async function getWriterSession(): Promise<WriterSession | null> {
  const store = await cookies();
  return verifyWriterSessionToken(store.get(WRITER_SESSION_COOKIE)?.value, writerSessionSecret());
}
