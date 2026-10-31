import { AdminHeader } from "@/components/admin/admin-header";
import { AgentOffice } from "@/components/admin/office/agent-office";
import { getOfficeData } from "@/services/office.service";
import { adminMetadata } from "@/lib/admin-pages";

export const dynamic = "force-dynamic";
export const metadata = adminMetadata("/admin/office");

export default async function AdminOfficePage() {
  return (
    <>
      <AdminHeader title="Bureau des agents" description="Les 4 agents IA qui font tourner Bobo News, en direct. Cliquez sur un agent pour voir sa mission et sa dernière action." />
      <AgentOffice initial={await getOfficeData()} />
    </>
  );
}
