import { requireHq } from "@/lib/hq";
import { listClients } from "@/lib/clients";
import { ClientAdmin } from "@/components/admin/ClientAdmin";

export const dynamic = "force-dynamic";

/** HQ: set up a restaurant for a client. Needs the Clients permission. */
export default async function HqNewClientPage() {
  await requireHq({ perm: "clients" });
  const clients = await listClients();

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-extrabold">Set up a new client</h1>
      <ClientAdmin clients={clients} />
    </div>
  );
}
