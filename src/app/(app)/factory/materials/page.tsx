"use client";
import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowDownToLine, ArrowUpFromLine, Bot, ScanBarcode } from "lucide-react";
import { useCRM, useData } from "@/store/crm-store";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { KpiCard, PageHeader } from "@/components/shared/page";
import { useAuth } from "@/components/shared/hooks";
import { askAI } from "@/lib/ai-client";
import * as mfg from "@/services/mfg-service";
import * as erp from "@/services/erp-service";
import { factoryContext, lowMaterials, plannedDemand } from "@/services/mfg-selectors";
import { onHandOf } from "@/services/erp-domain";
import { docHref } from "@/services/docflow";
import { todayISO } from "@/services/domain";
import { MOVE_TYPE } from "@/lib/constants";
import { fmtDateTime } from "@/lib/utils";

export default function MaterialsPage() {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const router = useRouter();
  const { access, user } = useAuth();
  const canEdit = access("manufacturing", "edit") || access("inventory", "edit");
  const [code, setCode] = React.useState("");
  const [qty, setQty] = React.useState(1);
  const [prOpen, setPrOpen] = React.useState(false);
  const scanRef = React.useRef<HTMLInputElement>(null);
  const items = data.products.filter((p) => p.category === "วัตถุดิบ" || p.category === "สินค้าสำเร็จรูป");
  const low = lowMaterials(data);
  const lowIds = new Set(low.map((l) => l.p.id));
  const ids = new Set(items.map((p) => p.id));
  const moves = data.moves.filter((mv) => ids.has(mv.productId)).slice(0, 12);
  const P = (id: string) => data.products.find((p) => p.id === id);
  const scan = (mode: "IN" | "OUT") => {
    if (exec((d, c) => mfg.scanStock(d, { code, qty, mode }, c)).ok) {
      setCode("");
      setQty(1);
      scanRef.current?.focus();
    }
  };
  const section = (cat: string, title: string) => (
    <Card className="mb-4 p-0">
      <div className="border-b border-hairline px-4 py-2.5 text-[14px] font-semibold text-ink">{title}</div>
      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead className="text-left text-[11.5px] text-slate-500">
            <tr>
              <th className="px-4 py-2 font-medium">รหัส / บาร์โค้ด</th>
              <th className="px-2 py-2 font-medium">ชื่อ</th>
              <th className="px-2 py-2 text-right font-medium">คงเหลือ</th>
              {cat === "วัตถุดิบ" && <th className="px-2 py-2 text-right font-medium">ใบสั่งผลิตรอใช้</th>}
              <th className="px-2 py-2 text-right font-medium">จุดสั่งซื้อ</th>
              <th className="px-4 py-2 font-medium">สถานะ</th>
            </tr>
          </thead>
          <tbody>
            {items
              .filter((p) => p.category === cat)
              .map((p) => {
                const on = onHandOf(data, p.id);
                const dem = cat === "วัตถุดิบ" ? Math.ceil(plannedDemand(data, p.id)) : 0;
                const isLow = cat === "วัตถุดิบ" ? lowIds.has(p.id) : on < p.reorderPoint;
                return (
                  <tr key={p.id} className="border-t border-hairline">
                    <td className="px-4 py-2">
                      <button className="docno cursor-pointer text-[#017e84] hover:underline" onClick={() => setCode(p.sku)} title="ใส่รหัสในช่องสแกน">
                        {p.sku}
                      </button>
                    </td>
                    <td className="px-2 py-2">
                      <Link href={`/inventory/product/?id=${p.id}`} className="hover:underline">{p.name}</Link>
                    </td>
                    <td className="px-2 py-2 text-right tabular-nums">{on.toLocaleString()} {p.unit}</td>
                    {cat === "วัตถุดิบ" && <td className="px-2 py-2 text-right tabular-nums">{dem ? dem.toLocaleString() : "-"}</td>}
                    <td className="px-2 py-2 text-right tabular-nums">{p.reorderPoint.toLocaleString()}</td>
                    <td className="px-4 py-2">{isLow ? <Badge tone="amber">ต่ำกว่าจุดสั่งซื้อ</Badge> : <Badge tone="green">ปกติ</Badge>}</td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </Card>
  );
  return (
    <div>
      <PageHeader
        title="วัตถุดิบและบาร์โค้ด"
        description="ยอดคงเหลือวัตถุดิบและสินค้าสำเร็จรูป สแกนบาร์โค้ดรับเข้าและเบิกจ่าย ยอดอัปเดตทันที"
        actions={
          low.length > 0 && (
            <Button variant="outline" onClick={() => setPrOpen(true)} data-testid="mat-ai-pr">
              <Bot /> ให้ AI ร่างใบขอซื้อ ({low.length} รายการ)
            </Button>
          )
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-2.5 md:grid-cols-4">
        <KpiCard label="วัตถุดิบ" value={items.filter((p) => p.category === "วัตถุดิบ").length} />
        <KpiCard label="ต่ำกว่าจุดสั่งซื้อ" value={low.length} tone={low.length ? "amber" : "slate"} />
        <KpiCard label="สินค้าสำเร็จรูป" value={items.filter((p) => p.category === "สินค้าสำเร็จรูป").length} />
        <KpiCard label="เคลื่อนไหววันนี้" value={data.moves.filter((mv) => ids.has(mv.productId) && mv.at.slice(0, 10) === todayISO()).length} />
      </div>
      {canEdit && (
        <Card className="mb-4 p-4" data-testid="scan-box">
          <div className="mb-2 flex items-center gap-2 text-[14px] font-semibold text-ink">
            <ScanBarcode className="size-4" /> สแกนบาร์โค้ด
          </div>
          <div className="flex flex-wrap items-end gap-2">
            <Field label="รหัส / บาร์โค้ด" className="w-56">
              <Input ref={scanRef} value={code} onChange={(e) => setCode(e.target.value)} onKeyDown={(e) => e.key === "Enter" && scan("OUT")} placeholder="สแกนหรือพิมพ์ เช่น RM-SPCC-12" data-testid="scan-code" />
            </Field>
            <Field label="จำนวน" className="w-28">
              <Input type="number" min={1} value={qty} onChange={(e) => setQty(Number(e.target.value))} data-testid="scan-qty" />
            </Field>
            <Button variant="outline" onClick={() => scan("IN")} data-testid="scan-in">
              <ArrowDownToLine /> รับเข้า
            </Button>
            <Button onClick={() => scan("OUT")} data-testid="scan-out">
              <ArrowUpFromLine /> เบิกจ่าย
            </Button>
          </div>
          <div className="mt-1.5 text-[11.5px] text-slate-500">เครื่องสแกนบาร์โค้ดทั่วไปพิมพ์รหัสแล้วกด Enter ให้เอง ระบบจะเบิกจ่ายทันที · คลิกรหัสในตารางเพื่อทดลอง</div>
        </Card>
      )}
      {section("วัตถุดิบ", "วัตถุดิบ")}
      {section("สินค้าสำเร็จรูป", "สินค้าสำเร็จรูป")}
      <Card className="p-0">
        <div className="border-b border-hairline px-4 py-2.5 text-[14px] font-semibold text-ink">ความเคลื่อนไหวล่าสุด</div>
        <table className="w-full text-[13px]">
          <tbody>
            {moves.map((mv) => (
              <tr key={mv.id} className="border-t border-hairline first:border-t-0">
                <td className="px-4 py-1.5 text-[12px] text-slate-500">{fmtDateTime(mv.at)}</td>
                <td className="px-2 py-1.5">{P(mv.productId)?.name}</td>
                <td className="px-2 py-1.5"><Badge tone={mv.qty >= 0 ? "green" : "orange"}>{MOVE_TYPE[mv.type]}</Badge></td>
                <td className={`px-2 py-1.5 text-right tabular-nums ${mv.qty < 0 ? "text-orange-700" : "text-green-700"}`}>{mv.qty > 0 ? "+" : ""}{mv.qty.toLocaleString()}</td>
                <td className="px-4 py-1.5 text-[12px] text-slate-500">{mv.refNo ?? mv.note ?? ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <LowStockPRDialog
        open={prOpen}
        onClose={() => setPrOpen(false)}
        lines={low.map((l) => ({ productId: l.p.id, qty: l.suggest || l.reorderPoint }))}
        context={factoryContext(data)}
        company={data.settings.companyNameTh}
        user={user ? `${user.name} (${user.position})` : ""}
        onSubmit={(reason, lines, neededBy) => {
          const r = exec((d, c) => erp.createPR(d, { reason, neededBy, lines }, c));
          if (r.ok) {
            setPrOpen(false);
            router.push(docHref.PR(r.value));
          }
        }}
      />
    </div>
  );
}

function LowStockPRDialog({ open, onClose, lines, context, company, user, onSubmit }: { open: boolean; onClose: () => void; lines: { productId: string; qty: number }[]; context: string; company: string; user: string; onSubmit: (reason: string, lines: { productId: string; qty: number }[], neededBy: string) => void }) {
  const data = useData();
  const [rows, setRows] = React.useState(lines);
  const [reason, setReason] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const d7 = new Date(Date.now() + 7 * 864e5);
  const [neededBy, setNeededBy] = React.useState(`${d7.getFullYear()}-${String(d7.getMonth() + 1).padStart(2, "0")}-${String(d7.getDate()).padStart(2, "0")}`);
  const P = (pid: string) => data.products.find((p) => p.id === pid);
  React.useEffect(() => {
    if (!open) return;
    setRows(lines);
    setBusy(true);
    const list = lines.map((l) => `${P(l.productId)?.sku} ${P(l.productId)?.name} ${l.qty} ${P(l.productId)?.unit}`).join(", ");
    askAI({ messages: [{ role: "user", content: `ร่างเหตุผลขอซื้อ 2-3 ประโยค ภาษาทางการสั้นๆ สำหรับใบขอซื้อวัตถุดิบที่ต่ำกว่าจุดสั่งซื้อ: ${list} อ้างอิงยอดคงเหลือ จุดสั่งซื้อ และใบสั่งผลิตที่รอใช้จากข้อมูล ตอบเฉพาะข้อความเหตุผล` }], context, company, user }).then((r) => {
      setReason(r ?? "วัตถุดิบต่ำกว่าจุดสั่งซื้อ ขอซื้อเพิ่มเพื่อรองรับใบสั่งผลิตที่วางแผนไว้และรักษาระดับสต๊อกขั้นต่ำ");
      setBusy(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title="ร่างใบขอซื้อวัตถุดิบ (AI ช่วยร่าง)"
        description="จำนวนแนะนำ = เติมให้ถึง 2 เท่าของจุดสั่งซื้อ หักของที่กำลังเข้า ตรวจและแก้ไขได้ก่อนส่ง ใบขอซื้อจะเข้าขั้นตอนอนุมัติตามปกติ"
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button onClick={() => onSubmit(reason, rows.filter((r) => r.qty > 0), neededBy)} disabled={busy || !reason.trim()} data-testid="mat-pr-submit">ส่งใบขอซื้อ</Button>
          </>
        }
      >
        <table className="w-full text-[13px]">
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.productId} className="border-t border-hairline first:border-t-0">
                <td className="py-1.5">{P(r.productId)?.sku} · {P(r.productId)?.name}</td>
                <td className="py-1.5">
                  <div className="flex items-center justify-end gap-1.5">
                    <Input type="number" className="h-8 w-24 text-right" value={r.qty} onChange={(e) => setRows((x) => x.map((y, j) => (j === i ? { ...y, qty: Number(e.target.value) } : y)))} />
                    <span className="text-[12px] text-slate-500">{P(r.productId)?.unit}</span>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 grid gap-3 sm:grid-cols-[1fr_180px]">
          <Field label="เหตุผล (AI ร่าง แก้ไขได้)">
            <Textarea rows={4} value={busy ? "กำลังร่าง…" : reason} onChange={(e) => setReason(e.target.value)} disabled={busy} />
          </Field>
          <Field label="ต้องการภายใน">
            <Input type="date" value={neededBy} onChange={(e) => setNeededBy(e.target.value)} />
          </Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
