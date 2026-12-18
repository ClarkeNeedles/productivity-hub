import { notFound } from "next/navigation";
import ModuleSettingsPage from "@/components/module-shell/module-settings-page";
import { USER_MODULE_IDS, type UserModuleId } from "@/configs/modules-config";

type ModuleSettingsRouteProps = {
  params: Promise<{ moduleId: string }>;
};

export default async function ModuleSettingsRoute({ params }: ModuleSettingsRouteProps) {
  const { moduleId } = await params;

  if (!USER_MODULE_IDS.includes(moduleId as UserModuleId)) {
    notFound();
  }

  return <ModuleSettingsPage moduleId={moduleId as UserModuleId} />;
}
