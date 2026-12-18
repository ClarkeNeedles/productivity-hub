"use client";

import { useMemo } from "react";
import { useShallow } from "zustand/react/shallow";
import { ModuleCardFrame } from "@/components/module-shell/module-card-frame";
import { useModulesStore } from "@/providers/module-stores-provider";
import { useMetricsStore } from "@/providers/module-stores-provider";
import type { UserModuleId } from "@/configs/modules-config";
import { MODULE_LIST } from "@/configs/add-module-config";
import { AVAILABLE_MODULE_METRICS } from "@/configs/metrics-config";

type ModuleCardProps = {
  moduleId: UserModuleId;
  onOpen: (moduleId: UserModuleId) => void;
};

export default function ModuleCard({ moduleId, onOpen }: ModuleCardProps) {
  const moduleInstance = MODULE_LIST[moduleId];
  const activeMetricIds = useMetricsStore(
    useShallow((state) => state.activeModuleMetricIds[moduleId] || [])
  );

  const removeModuleId = useModulesStore((state) => state.removeModuleId);

  const activeMetrics = useMemo(() => {
    return (AVAILABLE_MODULE_METRICS[moduleId] || []).filter((metric) =>
      activeMetricIds.includes(metric.id)
    );
  }, [activeMetricIds, moduleId]);

  if (!moduleInstance) return null;

  return (
    <ModuleCardFrame
      moduleInstance={moduleInstance}
      metrics={activeMetrics}
      onOpen={() => onOpen(moduleId)}
      onRemove={() => removeModuleId(moduleId)}
    />
  );
}
