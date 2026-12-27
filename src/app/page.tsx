import AppShell from "@/components/layout/AppShell";
import { getDashboard } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const dashboard = await getDashboard();
  return <AppShell initialDashboard={dashboard} />;
}
