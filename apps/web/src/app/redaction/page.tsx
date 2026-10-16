import { getWriterSession } from "@/lib/server/writer-auth";
import { WriterDashboard } from "@/components/redaction/writer-dashboard";

export default async function RedactionHome() {
  const session = await getWriterSession();
  return <WriterDashboard writerName={session?.name ?? ""} />;
}
