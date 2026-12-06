"use client";
import { Thumb } from "@/components/ui/thumb";
import { productImage } from "@/lib/product-image";
import * as React from "react";
import { useCRM, useData } from "@/store/crm-store";
import * as erp from "@/services/erp-service";
import { stockInfo, onHandOf, isStockProduct } from "@/services/erp-domain";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { SearchSelect } from "@/components/ui/search-select";
import { Checkbox } from "@/components/ui/misc";
import { ITEM_TYPE } from "@/lib/constants";
import type { ItemType, Product } from "@/lib/types";
import { HOUSE_BRAND } from "@/lib/brand";

export type StockAction = "transfer" | "issue" | "count";

export function StockActionDialog({ value, onClose }: { value: { kind: StockAction; productId?: string } | null; onClose: () => void }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [pid, setPid] = React.useState("");
  const [from, setFrom] = React.useState("WH1");
  const [to, setTo] = React.useState("WH2");
  const [qty, setQty] = React.useState("1");
  const [note, setNote] = React.useState("");
  const [projectId, setProjectId] = React.useState("");
  React.useEffect(() => {
    if (!value) return;
    setPid(value.productId ?? "");
    setFrom("WH1");
    setTo("WH2");
    setQty(value.kind === "count" ? "" : "1");
    setNote("");
    setProjectId("");
  }, [value]);
  if (!value) return null;
  const kind = value.kind;
  const info = pid ? stockInfo(data, pid, from) : null;
  const submit = () => {
    const n = Number(qty);
    const r =
      kind === "transfer"
        ? exec((d, c) => erp.transferStock(d, { productId: pid, from, to, qty: n, note }, c))
        : kind === "issue"
          ? exec((d, c) => erp.issueStock(d, { productId: pid, warehouseId: from, qty: n, note: note || "เบิกใช้ภายใน", projectId: projectId || undefined }, c))
          : exec((d, c) => erp.requestAdjustment(d, { productId: pid, warehouseId: from, countedQty: n, reason: note, isCount: true }, c));
    if (r.ok) onClose();
  };
  const title = kind === "transfer" ? "โอนย้ายสินค้าระหว่างคลัง" : kind === "issue" ? "เบิกสินค้า (ใช้ภายใน / เข้าโครงการ)" : "ตรวจนับ / ปรับยอดสต๊อก";
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} description={kind === "count" ? "ผลต่างจากระบบจะส่งไปให้ผู้มีอำนาจอนุมัติใน Approval Center ก่อนปรับยอดจริง" : "ระบบไม่อนุญาตให้สต๊อกติดลบ และย้าย/เบิกได้เฉพาะยอดที่ไม่ได้ถูกจอง"} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button disabled={!pid || qty === ""} onClick={submit}>{kind === "count" ? "ส่งผลตรวจนับ" : "บันทึก"}</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="สินค้า" required className="sm:col-span-2">
            <SearchSelect value={pid} onChange={setPid} options={data.products.filter((p) => isStockProduct(p)).map((p) => ({ value: p.id, label: `${p.sku} · ${p.name}` }))} />
          </Field>
          <Field label={kind === "transfer" ? "จากคลัง" : "คลัง"}>
            <Select value={from} onChange={setFrom} options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />
          </Field>
          {kind === "transfer" && (
            <Field label="ไปคลัง">
              <Select value={to} onChange={setTo} options={data.warehouses.map((w) => ({ value: w.id, label: `${w.code} · ${w.name}` }))} />
            </Field>
          )}
          {kind === "issue" && (
            <Field label="เข้าโครงการ (ถ้ามี)">
              <Select value={projectId} onChange={setProjectId} allowEmpty emptyLabel="ไม่ระบุ" options={data.projects.filter((p) => p.status !== "ACCEPTED").map((p) => ({ value: p.id, label: `${p.no} · ${p.name}` }))} />
            </Field>
          )}
          <Field label={kind === "count" ? "จำนวนที่นับได้จริง" : "จำนวน"} required>
            <Input type="number" min={0} value={qty} onChange={(e) => setQty(e.target.value)} />
          </Field>
          <Field label={kind === "count" ? "เหตุผล / หมายเหตุ" : "หมายเหตุ"} required={kind === "count"} className="sm:col-span-2">
            <Input value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </div>
        {info && (
          <div className="mt-3 rounded bg-slate-50 p-2 text-xs text-slate-600">
            คลัง {from}: คงคลัง {onHandOf(data, pid, from)} · จอง {info.reserved} · พร้อมใช้ {info.available}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Downscale an uploaded photo (max 480px) so it fits comfortably in LocalStorage */
async function toThumbDataUrl(file: File): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
    const scale = Math.min(1, 480 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * scale);
    c.height = Math.round(img.height * scale);
    c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.82);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProductDialog({ value, onClose }: { value: Partial<Product> | null; onClose: () => void }) {
  const data = useData();
  const exec = useCRM((s) => s.exec);
  const [f, setF] = React.useState<Partial<Product>>({});
  React.useEffect(() => setF(value ?? {}), [value]);
  if (!value) return null;
  const n = (k: keyof Product) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: Number(e.target.value) });
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="lg" title={f.id ? `แก้ไขสินค้า ${f.sku}` : "เพิ่มสินค้า / บริการ"} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => exec((d, c) => erp.upsertProduct(d, { ...f, sku: f.sku ?? "", name: f.name ?? "" }, c)).ok && onClose()}>บันทึก</Button></>}>
        <div className="grid gap-3 sm:grid-cols-3">
          <Field label="SKU" required><Input value={f.sku ?? ""} onChange={(e) => setF({ ...f, sku: e.target.value })} /></Field>
          <Field label="ชื่อสินค้า" required className="sm:col-span-2"><Input value={f.name ?? ""} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="แบรนด์"><Select value={f.brand ?? ""} onChange={(v) => setF({ ...f, brand: v })} options={[...new Set([...(f.brand ? [f.brand] : []), ...data.settings.brands, `${HOUSE_BRAND} Service`])].map((b) => ({ value: b, label: b }))} /></Field>
          <Field label="รุ่น (Model)"><Input value={f.model ?? ""} onChange={(e) => setF({ ...f, model: e.target.value })} /></Field>
          <Field label="หมวดหมู่"><Select value={f.category ?? ""} onChange={(v) => setF({ ...f, category: v })} options={[...new Set(data.settings.categories)].map((c) => ({ value: c, label: c }))} /></Field>
          <Field label="ประเภทสินค้า"><Select value={f.type ?? "HARDWARE"} onChange={(v) => setF({ ...f, type: v as ItemType, serialTracked: v === "SERIAL_HW", licenseTracked: v === "LICENSE" || v === "SUBSCRIPTION" })} options={(Object.keys(ITEM_TYPE) as ItemType[]).map((t) => ({ value: t, label: ITEM_TYPE[t].label }))} /></Field>
          <Field label="ผู้ขายหลัก"><Select value={f.supplierId ?? ""} onChange={(v) => setF({ ...f, supplierId: v })} allowEmpty emptyLabel="-" options={data.suppliers.map((s) => ({ value: s.id, label: s.name }))} /></Field>
          <Field label="หน่วย"><Select value={f.unit ?? "ชิ้น"} onChange={(v) => setF({ ...f, unit: v })} options={data.settings.uoms.map((u) => ({ value: u, label: u }))} /></Field>
          <Field label="ต้นทุน"><Input type="number" value={f.cost ?? 0} onChange={n("cost")} /></Field>
          <Field label="ราคาขาย"><Input type="number" value={f.price ?? 0} onChange={n("price")} /></Field>
          <Field label="ราคาขายขั้นต่ำ"><Input type="number" value={f.minPrice ?? 0} onChange={n("minPrice")} /></Field>
          <Field label="ประกัน (เดือน)"><Input type="number" value={f.warrantyMonths ?? 12} onChange={n("warrantyMonths")} /></Field>
          <Field label="จุดสั่งซื้อ (Reorder Point)"><Input type="number" value={f.reorderPoint ?? 0} onChange={n("reorderPoint")} /></Field>
          <div className="flex flex-col justify-end gap-1.5 text-sm">
            <label className="flex items-center gap-2"><Checkbox checked={!!f.serialTracked} onCheckedChange={(v) => setF({ ...f, serialTracked: v })} /> ติดตาม Serial</label>
            <label className="flex items-center gap-2"><Checkbox checked={!!f.licenseTracked} onCheckedChange={(v) => setF({ ...f, licenseTracked: v })} /> ติดตาม License</label>
            <label className="flex items-center gap-2"><Checkbox checked={f.vat ?? true} onCheckedChange={(v) => setF({ ...f, vat: v })} /> คิด VAT</label>
          </div>
        </div>
        <div className="mt-4 flex items-center gap-3 border-t border-hairline pt-3">
          <Thumb src={productImage({ category: f.category ?? "", name: f.name ?? "", model: f.model ?? "", image: f.image })} size={64} />
          <div className="text-xs text-slate-600">
            <div className="font-medium text-slate-800">ภาพสินค้า</div>
            <div>{f.image ? "ใช้ภาพที่อัปโหลด" : "ใช้ภาพตัวอย่างตามหมวดหมู่ (Unsplash)"}</div>
            <div className="mt-1.5 flex gap-2">
              <label className="cursor-pointer rounded border border-hairline bg-white px-2 py-1 text-slate-700 hover:bg-slate-50">
                อัปโหลดภาพ
                <input type="file" accept="image/*" className="hidden" onChange={async (e) => { const file = e.target.files?.[0]; if (file) setF({ ...f, image: await toThumbDataUrl(file) }); }} />
              </label>
              {f.image && <button type="button" className="cursor-pointer rounded border border-hairline px-2 py-1 text-slate-700 hover:bg-slate-50" onClick={() => setF({ ...f, image: undefined })}>ใช้ภาพตามหมวดหมู่</button>}
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
