import { redirect } from "next/navigation";
import AppShell from "@/components/layout/app-shell";
import { ModuleStoresProvider } from "@/providers/module-stores-provider";
import { createClient } from "@/utils/supabase/server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  return (
    <ModuleStoresProvider userId={user.id}>
      <AppShell>{children}</AppShell>
    </ModuleStoresProvider>
  );
}
