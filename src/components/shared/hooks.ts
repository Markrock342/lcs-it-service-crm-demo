"use client";
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useData, useSession } from "@/store/crm-store";
import { canAccess, hasCap, type Capability, type ModuleKey } from "@/lib/permissions";

export function useLookup() {
  const data = useData();
  return useMemo(() => {
    const company = new Map(data.companies.map((c) => [c.id, c]));
    const contact = new Map(data.contacts.map((c) => [c.id, c]));
    const employee = new Map(data.employees.map((e) => [e.id, e]));
    const deal = new Map(data.deals.map((x) => [x.id, x]));
    const product = new Map(data.products.map((x) => [x.id, x]));
    const supplier = new Map(data.suppliers.map((x) => [x.id, x]));
    const warehouse = new Map(data.warehouses.map((x) => [x.id, x]));
    return {
      company,
      contact,
      employee,
      deal,
      product,
      supplier,
      warehouse,
      pName: (id?: string) => (id ? product.get(id)?.name ?? id : "-"),
      supName: (id?: string) => (id ? supplier.get(id)?.name ?? id : "-"),
      whName: (id?: string) => (id ? warehouse.get(id)?.name ?? id : "-"),
      empName: (id?: string) => (id ? employee.get(id)?.name ?? id : "-"),
      coName: (id?: string) => (id ? company.get(id)?.name ?? id : "-"),
      ctName: (id?: string) => (id ? contact.get(id)?.name ?? "-" : "-"),
    };
  }, [data]);
}

export function useAuth() {
  const session = useSession((s) => s.session);
  const data = useData();
  const user = session ? data.employees.find((e) => e.id === session.userId) : undefined;
  return {
    session,
    user,
    role: session?.role,
    access: (m: ModuleKey, level: "view" | "edit" = "view") => canAccess(session?.role, m, level),
    cap: (c: Capability) => hasCap(session?.role, c),
  };
}

/** Reads ?id= from the URL (static-export friendly detail pages) */
export function useQueryId() {
  const sp = useSearchParams();
  const [id, setId] = useState<string | null>(null);
  const v = sp.get("id");
  useEffect(() => setId(v), [v]);
  return id;
}
