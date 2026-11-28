"use client";
import * as React from "react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/label";
import { Input, Textarea } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { fmt } from "@/lib/utils";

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

export function PayDialog({ open, onClose, outstanding, onSubmit, title = "จ่ายชำระผู้ขาย" }: { open: boolean; onClose: () => void; outstanding: number; onSubmit: (amount: number, method: string) => void; title?: string }) {
  const [amt, setAmt] = React.useState("");
  const [method, setMethod] = React.useState("โอนเงิน");
  React.useEffect(() => { if (open) setAmt(String(Math.round(outstanding * 100) / 100)); }, [open, outstanding]);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={title} description={`ยอดคงค้าง ${fmt(outstanding, 2)} บาท — จ่ายบางส่วนได้`} footer={<><Button variant="outline" onClick={onClose}>ยกเลิก</Button><Button onClick={() => onSubmit(Number(amt) || 0, method)}>บันทึก</Button></>}>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="จำนวนเงิน"><Input type="number" value={amt} onChange={(e) => setAmt(e.target.value)} /></Field>
          <Field label="วิธีชำระ"><Select value={method} onChange={setMethod} options={["โอนเงิน", "เช็ค", "เงินสด"].map((x) => ({ value: x, label: x }))} /></Field>
        </div>
      </DialogContent>
    </Dialog>
  );
}
