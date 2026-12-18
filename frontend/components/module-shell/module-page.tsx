"use client";

import { addModuleModule } from "@/components/modules/add-module-module";
import { ModulePageFrame } from "@/components/module-shell/module-page-frame";
import { MODULE_LIST } from "@/configs/add-module-config";
import { ADD_MODULE_ID, type FocusedModuleId } from "@/configs/modules-config";

type ModulePageProps = {
  moduleId: FocusedModuleId;
  showBackButton?: boolean;
};

export default function ModulePage({ moduleId, showBackButton }: ModulePageProps) {
  const definition = moduleId === ADD_MODULE_ID ? addModuleModule : MODULE_LIST[moduleId];

  // Guard safety fallback check if the module was unmounted while open
  if (!definition) return null;

  const Page = definition.page;

  return (
    <ModulePageFrame
      title={definition.title}
      backHref="/modules"
      backLabel="Back to modules"
      showBackButton={showBackButton}
    >
      <Page />
    </ModulePageFrame>
  );
}
