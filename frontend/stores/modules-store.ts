import { createStore } from "zustand";
import { USER_MODULE_IDS, type UserModuleId } from "@/configs/modules-config";
import { createClient } from "@/utils/supabase/client";

export interface ModulesStateProps {
  userId: string | null;
  activeModuleIds: UserModuleId[];
  error: string | null;
}

export interface ModulesActions {
  fetchActiveModuleIds: () => Promise<void>;
  addModuleId: (moduleId: UserModuleId) => Promise<void>;
  removeModuleId: (moduleId: UserModuleId) => Promise<void>;
}

export type ModulesStore = ModulesStateProps & ModulesActions;

const supabase = createClient();

// Create a function that constructs the store instance on-demand
export const createModulesStore = (
  initProps: Partial<ModulesStateProps> = {},
  onMembershipSaved?: (ids: readonly UserModuleId[]) => Promise<void>
) => {
  return createStore<ModulesStore>((set, get) => {
    let pending = Promise.resolve();

    function enqueue(operation: () => Promise<void>) {
      const result = pending.then(operation);
      pending = result.catch(() => undefined);
      return result;
    }

    async function applyMembership(activeModuleIds: UserModuleId[]) {
      set({ activeModuleIds, error: null });
      await onMembershipSaved?.(activeModuleIds);
    }

    return {
      userId: null,
      activeModuleIds: [],
      error: null,
      ...initProps, // Allows passing initial hydration data from Server Components

      fetchActiveModuleIds: () =>
        enqueue(async () => {
          const { userId } = get();
          if (!userId) return;

          // Select all rows (modules) for that user
          const { data, error } = await supabase
            .from("user_modules")
            .select("module_id")
            .eq("user_id", userId);

          if (error) {
            set({ error: error.message });
            return;
          }

          if (data) {
            // Extract the flat string list of active IDs
            const savedIds: string[] = data.map((row: { module_id: string }) => row.module_id);

            // Ignore unknown IDs so stale or invalid database rows cannot index the catalog
            const activeModuleIds = savedIds.filter((id): id is UserModuleId =>
              USER_MODULE_IDS.some((moduleId) => moduleId === id)
            );

            await applyMembership(activeModuleIds);
          }
        }),

      addModuleId: (moduleId) =>
        enqueue(async () => {
          const { userId, activeModuleIds } = get();
          if (!userId || activeModuleIds.includes(moduleId)) return;

          // Insert the relational row securely over the wire
          const { error } = await supabase.from("user_modules").insert({
            user_id: userId,
            module_id: moduleId,
          });

          if (error) {
            console.error("Failed to sync pinned module to cloud:", error.message);
            set({ error: "Failed to persist module selection configuration." });
            return;
          }

          await applyMembership([...activeModuleIds, moduleId]);
        }),

      removeModuleId: (moduleId) =>
        enqueue(async () => {
          const { userId, activeModuleIds } = get();
          if (!userId) return;

          // Wipe out the database relationship tracking row
          const { error } = await supabase
            .from("user_modules")
            .delete()
            .eq("user_id", userId)
            .eq("module_id", moduleId);

          if (error) {
            console.error("Failed to remove module from cloud registry:", error.message);
            set({ error: "Failed to remove dashboard module placement." });
            return;
          }

          await applyMembership(activeModuleIds.filter((id) => id !== moduleId));
        }),
    };
  });
};
