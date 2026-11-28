import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { CONTRACT_STATUS, PRIORITY, QUOTE_STATUS, STAGE, TICKET_STATUS, TIER } from "@/lib/constants";
import type { ContractStatus, CustomerTier, DealStage, QuotationStatus, TicketPriority, TicketStatus } from "@/lib/types";
import type { SlaState } from "@/services/domain";

export const StageBadge = ({ s }: { s: DealStage }) => <Badge tone={STAGE[s].tone} dot>{STAGE[s].label}</Badge>;
export const QuoteBadge = ({ s }: { s: QuotationStatus }) => <Badge tone={QUOTE_STATUS[s].tone} dot>{QUOTE_STATUS[s].label}</Badge>;
export const ContractBadge = ({ s }: { s: ContractStatus }) => <Badge tone={CONTRACT_STATUS[s].tone} dot>{CONTRACT_STATUS[s].label}</Badge>;
export const TicketBadge = ({ s }: { s: TicketStatus }) => <Badge tone={TICKET_STATUS[s].tone} dot>{TICKET_STATUS[s].label}</Badge>;
export const PriorityBadge = ({ p }: { p: TicketPriority }) => <Badge tone={PRIORITY[p].tone}>{PRIORITY[p].label}</Badge>;
export const TierBadge = ({ t }: { t: CustomerTier }) => <Badge tone={TIER[t].tone}>{TIER[t].label}</Badge>;

export function SlaBadge({ s }: { s: SlaState }) {
  const m: Record<SlaState, [string, "red" | "amber" | "green" | "slate"]> = {
    BREACHED: ["เกิน SLA", "red"],
    AT_RISK: ["ใกล้ครบ SLA", "amber"],
    OK: ["ภายใน SLA", "green"],
    MET: ["ทันตาม SLA", "green"],
    MISSED: ["ไม่ทัน SLA", "red"],
  };
  return <Badge tone={m[s][1]}>{m[s][0]}</Badge>;
}

export function EntityLink({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return (
    <Link href={href} onClick={(e) => e.stopPropagation()} className={"font-medium text-blue-700 hover:underline " + (className ?? "")}>
      {children}
    </Link>
  );
}
export const dealHref = (id: string) => `/deals/view/?id=${id}`;
export const companyHref = (id: string) => `/customers/view/?id=${id}`;
export const quoteHref = (id: string) => `/quotations/view/?id=${id}`;
export const ticketHref = (id: string) => `/tickets/view/?id=${id}`;
