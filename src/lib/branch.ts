"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/** Branch filter for lists & reports: "" = all branches combined (รวมทุกสาขา) */
export const useBranch = create<{ branch: string; setBranch: (b: string) => void }>()(
  persist((set) => ({ branch: "", setBranch: (branch) => set({ branch }) }), { name: "amporn-erp-branch", storage: createJSONStorage(() => localStorage) }),
);
