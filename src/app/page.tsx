"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "@/store/crm-store";
import { HOME_BY_ROLE } from "@/lib/permissions";

export default function Index() {
  const router = useRouter();
  const { session, hydrated } = useSession();
  useEffect(() => {
    if (!hydrated) return;
    router.replace(session ? HOME_BY_ROLE[session.role] : "/login/");
  }, [hydrated, session, router]);
  return <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">กำลังโหลด ServiceFlow CRM...</div>;
}
