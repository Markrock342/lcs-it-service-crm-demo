"use client";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { toast } from "sonner";
import type { CRMData, RoleKey, ServiceResult } from "@/lib/types";
import { createSeedData, DATA_VERSION } from "@/services/mock-seed";
import type { Ctx } from "@/services/crm-service";

// ---------------- Shared ERP data (LocalStorage — shared across tabs) ----------------
interface ERPState {
  data: CRMData;
  hydrated: boolean;
  lastSyncAt: string | null;
  exec: <T>(op: (d: CRMData, ctx: Ctx) => ServiceResult<T>, opts?: { silent?: boolean }) => ServiceResult<T>;
  resetDemo: () => void;
}

export const useCRM = create<ERPState>()(
  persist(
    (set, get) => ({
      data: createSeedData(),
      hydrated: false,
      lastSyncAt: null,
      exec: (op, opts) => {
        const s = useSession.getState().session;
        const ctx: Ctx = { userId: s?.userId ?? "E08", role: s?.role ?? "ADMIN" };
        let res: ServiceResult<any>;
        try {
          res = op(get().data, ctx);
        } catch (e) {
          console.error(e);
          res = { ok: false, error: "เกิดข้อผิดพลาดที่ไม่คาดคิด" };
        }
        if (res.ok) {
          set({ data: res.data, lastSyncAt: new Date().toISOString() });
          if (!opts?.silent && res.message) toast.success(res.message);
        } else if (!opts?.silent) {
          toast.error(res.error);
        }
        return res;
      },
      resetDemo: () => {
        set({ data: createSeedData(), lastSyncAt: new Date().toISOString() });
        toast.success("รีเซ็ตข้อมูล Demo เรียบร้อย — ข้อมูลกลับเป็นค่าเริ่มต้น");
      },
    }),
    {
      name: "lcs-serviceflow-crm-data",
      version: DATA_VERSION,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ data: s.data }),
      migrate: () => ({ data: createSeedData() }) as any,
    },
  ),
);

// ---------------- Session (per browser tab — so 2 tabs can simulate 2 departments) ----------------
export interface Session {
  userId: string;
  role: RoleKey;
  loginAt: string;
}
interface SessionState {
  session: Session | null;
  hydrated: boolean;
  login: (userId: string, role: RoleKey) => void;
  logout: () => void;
}

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
      session: null,
      hydrated: false,
      login: (userId, role) => set({ session: { userId, role, loginAt: new Date().toISOString() } }),
      logout: () => set({ session: null }),
    }),
    {
      name: "lcs-serviceflow-session",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ session: s.session }),
    },
  ),
);

// Mark hydration complete (persist may hydrate synchronously during create())
if (typeof window !== "undefined") {
  const markData = () => {
    const d = useCRM.getState().data;
    if (!d || d.version !== DATA_VERSION) useCRM.setState({ data: createSeedData() });
    useCRM.setState({ hydrated: true });
  };
  if (useCRM.persist.hasHydrated()) markData();
  else useCRM.persist.onFinishHydration(markData);
  const markSess = () => useSession.setState({ hydrated: true });
  if (useSession.persist.hasHydrated()) markSess();
  else useSession.persist.onFinishHydration(markSess);
}

// Live sync between browser tabs (e.g. Production tab updates → Sales tab sees it instantly)
if (typeof window !== "undefined") {
  window.addEventListener("storage", (e) => {
    if (e.key === "lcs-serviceflow-crm-data") {
      useCRM.persist.rehydrate();
      useCRM.setState({ lastSyncAt: new Date().toISOString() });
    }
  });
}

export function useData() {
  return useCRM((s) => s.data);
}
