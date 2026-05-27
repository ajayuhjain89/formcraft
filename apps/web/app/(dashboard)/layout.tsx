import { redirect } from "next/navigation";
import { createServerApi } from "~/trpc/server";
import { DashboardShell } from "~/components/dashboard/dashboard-shell";
import { AmbientBackdrop } from "~/components/atmosphere/ambient-backdrop";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const api = await createServerApi();
  let user = null;
  try {
    user = await api.auth.me.query();
  } catch {
    user = null;
  }
  if (!user) redirect("/login");
  return (
    <>
      <AmbientBackdrop />
      <DashboardShell user={user}>{children}</DashboardShell>
    </>
  );
}
