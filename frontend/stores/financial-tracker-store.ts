import { createStore } from "zustand";
import { createClient } from "@/utils/supabase/client";

export interface FinancialTrackerItem {
  id: string;
  user_id: string;
  // TODO: Add Financial Tracker fields
  created_at?: string;
}

export interface FinancialTrackerStateProps {
  userId: string | null;
  items: FinancialTrackerItem[];
  // TODO: Add other state props here
  error: string | null;
}

export interface FinancialTrackerActions {
  fetchFinancialTrackerItems: () => Promise<void>;
  addFinancialTrackerItem: (item: Omit<FinancialTrackerItem, "id" | "user_id" | "created_at">) => Promise<void>;
  removeFinancialTrackerItem: (id: string) => Promise<void>;
}

export type FinancialTrackerStore = FinancialTrackerStateProps & FinancialTrackerActions;

const supabase = createClient();

// Create a function that constructs the store instance on-demand
export const createFinancialTrackerStore = (initProps: Partial<FinancialTrackerStateProps> = {}) => {
  return createStore<FinancialTrackerStore>((set, get) => ({
    userId: null,
    items: [],
    error: null,
    ...initProps, // Allows passing initial hydration data from Server Components

    fetchFinancialTrackerItems: async () => {
      const { userId } = get();
      if (!userId) return;

      set({ error: null });

      const { data, error } = await supabase
        .from("user_module_data")
        .select("*")
        .eq("user_id", userId);

      if (error) {
        set({ error: error.message });
        return;
      }

      set({ items: data ?? [] });
    },

    addFinancialTrackerItem: async (newItem) => {
      const { userId, items } = get();
      if (!userId) return;

      const tempId = crypto.randomUUID();
      const optimisticItem: FinancialTrackerItem = {
        ...newItem,
        id: tempId,
        user_id: userId,
      };

      // Optimistically update local state
      set({ items: [...items, optimisticItem], error: null });

      const { data, error } = await supabase
        .from("user_module_data")
        .insert({
          ...newItem,
          user_id: userId,
        })
        .select()
        .single();

      if (error) {
        console.error("Failed to add Financial Tracker item:", error.message);
        set({
          items, // Rollback on failure
          error: "Failed to save Financial Tracker item.",
        });
        return;
      }

      // Replace optimistic item with real database row
      if (data) {
        set((state) => ({
          items: state.items.map((item) => (item.id === tempId ? data : item)),
        }));
      }
    },

    removeFinancialTrackerItem: async (id) => {
      const { userId, items } = get();
      if (!userId) return;

      // Optimistically remove item locally
      set({
        items: items.filter((item) => item.id !== id),
        error: null,
      });

      const { error } = await supabase
        .from("user_module_data")
        .delete()
        .eq("user_id", userId)
        .eq("id", id);

      if (error) {
        console.error("Failed to remove Financial Tracker item:", error.message);
        set({
          items, // Rollback on failure
          error: "Failed to delete Financial Tracker item.",
        });
      }
    },
  }));
};
