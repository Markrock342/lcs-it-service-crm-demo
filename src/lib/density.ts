"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type Density = "comfortable" | "compact";

/** Per-viewer table density preference */
export const useDensity = create<{ density: Density; setDensity: (d: Density) => void }>()(
  persist((set) => ({ density: "comfortable", setDensity: (density) => set({ density }) }), {
    name: "amporn-erp-density",
    storage: createJSONStorage(() => localStorage),
  }),
);
