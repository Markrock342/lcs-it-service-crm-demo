"use client";
import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { fmt } from "@/lib/utils";
import { useData } from "@/store/crm-store";

export function ReasonDialog({ open, onClose, title, onSubmit, label = "เหตุผล" }: { open: boolean; onClose: () => void; title: string; onSubmit: (r: string) => void; label?: string }) {
  const [r, setR] = React.useState("");
  React.useEffect(() => {
    if (open) setR("");
  }, [open]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={title}
        footer={
          <>
            <Button variant="outline" onClick={onClose}>ยกเลิก</Button>
            <Button disabled={!r.trim()} onClick={() => onSubmit(r)}>ยืนยัน</Button>
          </>
        }
      >
        <Field label={label} required>
          <Textarea value={r} onChange={(e) => setR(e.target.value)} rows={3} />
        </Field>
      </DialogContent>
    </Dialog>
  );
}

export interface PayInput {
  amount: number;
  method: string;
  wht?: number;
  whtPct?: number;
  bankId?: string;
  cheque?: { chequeNo: string; chequeDate: string };
}

/** Supplier payment: transfer / cheque / cash, optional withholding tax on the pre-VAT base */
export function PayDialog({ open, onClose, outstanding, base, onSubmit, title = "จ่ายชำระผู้ขาย" }: { open: boolean; onClose: () => void; outstanding: number; base?: number; onSubmit: (i: PayInput) => void; title?: string }) {
  const banks = useData().acct?.banks ?? [];
  const [amt, setAmt] = React.useState("");
  const [method, setMethod] = React.useState("โอนเงิน");
  const [pct, setPct] = React.useState("0");
  const [bankId, setBankId] = React.useState("");
  const [chq, setChq] = React.useState({ chequeNo: "", chequeDate: "" });
  const whtBase = base ?? outstanding;
  const wht = Math.round(((whtBase * (Number(pct) || 0)) / 100) * 100) / 100;
  React.useEffect(() => {
    if (!open) return;
    setPct("0");
    setMethod("โอนเงิน");
    setBankId(banks[0]?.id ?? "");
    setChq({ chequeNo: "", chequeDate: new Date().toISOString().slice(0, 10) });
    setAmt(String(Math.round(outstanding * 100) / 100));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, outstanding]);
  const changePct = (v: string) => {
    setPct(v);
    const w = Math.round(((whtBase * (Number(v) || 0)) / 100) * 100) / 100;
    setAmt(String(Math.round((outstanding - w) * 100) / 100));
  };
  const submit = () => onSubmit({ amount: Number(amt) || 0, method, wht: wht || undefined, whtPct: wht ? Number(pct) : undefined, bankId: method === "เงินสด" ? undefined : bankId || undefined, cheque: method === "เช็ค" ? chq : undefined });
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} description={`ยอดคงค้าง ${fmt(outstanding, 2)} บาท — จ่ายบางส่วนได้`} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={submit} data-testid="pay-submit">บันทึก</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="วิธีชำระ"><Select value={method} onChange={setMethod} options={["โอนเงิน", "เช็ค", "เงินสด"].map((x) => ({ value: x, label: x }))} /></Field>
          <Field label="หักภาษี ณ ที่จ่าย" hint={`ฐานก่อน VAT ${fmt(whtBase, 2)} บาท`}>
            <Select value={pct} onChange={changePct} options={["0", "1", "2", "3", "5"].map((x) => ({ value: x, label: x === "0" ? "ไม่หัก" : `${x}%` }))} />
          </Field>
          <Field label="ยอดจ่ายสุทธิ"><Input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="ยอดจ่ายสุทธิ" /></Field>
          <Field label="ภาษีหัก ณ ที่จ่าย"><Input readOnly value={fmt(wht, 2)} /></Field>
          {method !== "เงินสด" && banks.length > 0 && (
            <Field label="จ่ายจากบัญชี" className="sm:col-span-2"><Select value={bankId} onChange={setBankId} options={banks.map((b) => ({ value: b.id, label: `${b.bank} · ${b.name} · ${b.accountNo}` }))} /></Field>
          )}
          {method === "เช็ค" && (
            <>
              <Field label="เลขที่เช็ค"><Input value={chq.chequeNo} onChange={(e) => setChq({ ...chq, chequeNo: e.target.value })} aria-label="เลขที่เช็คจ่าย" /></Field>
              <Field label="วันที่หน้าเช็ค"><Input type="date" value={chq.chequeDate} onChange={(e) => setChq({ ...chq, chequeDate: e.target.value })} /></Field>
            </>
          )}
        </div>
        {wht > 0 && <p className="mt-2 text-[11.5px] text-slate-500">ระบบออกเลขที่หนังสือรับรองการหักภาษี ณ ที่จ่าย (50 ทวิ) ให้อัตโนมัติ — พิมพ์ได้ที่เมนูเจ้าหนี้</p>}
      </DialogContent>
    </Dialog>
  );
}
