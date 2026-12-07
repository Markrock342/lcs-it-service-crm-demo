"use client";
import * as React from "react";
import Link from "next/link";
import { ArrowRight, Camera, ClipboardCheck, DatabaseZap, Eye, MessageCircle, Network, Sparkles, Wand2 } from "lucide-react";
import { useData } from "@/store/crm-store";
import { askAssistant } from "@/lib/ai-bus";
import { AIOrb } from "@/components/ai/ai-ui";
import { watchItems } from "@/services/kim";
import { useAuth } from "@/components/shared/hooks";

const FEATURES = [
  { href: "#do", icon: Wand2, title: "สั่งแล้วทำให้เลย", desc: "พิมพ์สั่งเป็นภาษาคน KIM ร่างใบขอซื้อ ใบสั่งผลิต อีเมล หรืออนุมัติเอกสารให้ คุณแค่ตรวจแล้วกดยืนยัน", tag: "AI Agent" },
  { href: "/kim/scan/", icon: Camera, title: "ถ่ายรูป PO → ใบสั่งขาย", desc: "ถ่ายรูปใบสั่งซื้อกระดาษหรือ PDF ของลูกค้า KIM อ่านภาษาไทย จับคู่ลูกค้าและสินค้า แล้วร่างเอกสารขายให้", tag: "Vision" },
  { href: "/kim/impact/", icon: Network, title: "ผลกระทบลูกโซ่ & จำลองสถานการณ์", desc: "เครื่องเสียกระทบออเดอร์ไหน ช้ากี่วัน เสียเงินเท่าไร ย้ายไปเครื่องไหนได้ และ “ถ้ารับเพิ่ม 5,000 ชิ้น ทันไหม”", tag: "Planning" },
  { href: "/kim/line/", icon: MessageCircle, title: "KIM ใน LINE", desc: "สรุปเช้าส่งเข้า LINE อนุมัติเอกสารจากมือถือ หัวหน้าไลน์ผลิตพิมพ์บันทึกยอดผลิตและ QC ได้ในแชท", tag: "LINE OA" },
  { href: "/kim/quality/", icon: ClipboardCheck, title: "รายงาน 8D อัตโนมัติ", desc: "จากข้อร้องเรียนคุณภาพของลูกค้า KIM ร่างรายงาน 8D ครบ D1–D8 พร้อมพิมพ์ส่งลูกค้า OEM", tag: "Automotive" },
  { href: "/kim/schedule/", icon: Sparkles, title: "แผนส่งของ OEM → แผนผลิต", desc: "นำเข้าไฟล์ Delivery Schedule จากลูกค้า KIM เทียบสต๊อกและงานที่ผลิตอยู่ แล้วเสนอใบสั่งผลิตและวัตถุดิบที่ต้องซื้อ", tag: "Automotive" },
  { href: "/kim/migrate/", icon: DatabaseZap, title: "ย้ายระบบในวันเดียว", desc: "อัปโหลด Excel จาก Express / WINSpeed / ระบบเดิม KIM จับคู่คอลัมน์ ตรวจข้อมูล และนำเข้าให้", tag: "Onboarding" },
  { href: "/kim/watch/", icon: Eye, title: "KIM เฝ้าระวัง", desc: "ขายต่ำกว่าทุน ลูกค้าเกินวงเงิน ราคาซื้อพุ่ง เครื่องเสีย หนี้ค้าง KIM จับได้เองก่อนเสียหาย ไม่ต้องรอมีคนถาม", tag: "Proactive" },
];

const TRY = ["เปิดใบขอซื้อสินค้าที่ใกล้หมดให้หน่อย", "ร่างอีเมลทวงหนี้ลูกค้าที่ค้างนานที่สุด", "มีอะไรรออนุมัติบ้าง อนุมัติใบที่ด่วนให้หน่อย", "เปิดใบสั่งผลิตสินค้าขายดีเพิ่ม 500 ชิ้น ส่งภายใน 2 สัปดาห์"];

export default function KimHub() {
  const data = useData();
  const { user } = useAuth();
  const watch = React.useMemo(() => watchItems(data), [data]);
  const red = watch.filter((w) => w.tone === "red").length;
  return (
    <div className="mx-auto max-w-[1180px]">
      <section className="kim-hero ai-pop mb-5 p-5 sm:p-8" data-testid="kim-hero">
        <div className="relative flex flex-wrap items-start gap-5">
          <AIOrb size={64} busy />
          <div className="min-w-0 flex-1">
            <div className="text-[12px] font-semibold uppercase tracking-[0.18em] text-white/60">LCS ERP · AI Workforce</div>
            <h1 className="mt-1 text-[26px] font-semibold leading-tight sm:text-[32px]">KIM ไม่ได้แค่ตอบ แต่ทำงานแทนคุณ</h1>
            <p className="mt-2 max-w-[640px] text-[14px] leading-relaxed text-white/75">
              สวัสดีค่ะ{user ? ` คุณ${user.nickname}` : ""} KIM อ่านข้อมูลทั้งบริษัท จับปัญหาก่อนเกิด ร่างเอกสารให้ตรวจ และลงมือทำเมื่อคุณยืนยัน ทุกตัวเลขมาจากเอกสารจริงในระบบ
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/kim/watch/" className="flex h-9 items-center gap-2 rounded-full bg-white px-4 text-[13px] font-semibold text-[#2b1a27] transition active:scale-[0.97]">
                <Eye className="size-4" /> KIM เจอ {watch.length} เรื่องที่ควรดู{red ? ` · ด่วน ${red}` : ""}
              </Link>
              <button onClick={() => askAssistant()} className="flex h-9 cursor-pointer items-center gap-2 rounded-full bg-white/12 px-4 text-[13px] font-medium text-white ring-1 ring-white/25 backdrop-blur transition hover:bg-white/20 active:scale-[0.97]">
                <Sparkles className="size-4" /> คุยกับ KIM <kbd className="rounded bg-white/15 px-1.5 text-[10.5px]">⌘J</kbd>
              </button>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4" data-testid="kim-features">
        {FEATURES.map((f) => {
          const Icon = f.icon;
          const inner = (
            <>
              <div className="flex items-center justify-between">
                <span className="grid size-10 place-items-center rounded-2xl bg-gradient-to-br from-[#714B67] to-[#017e84] text-white shadow-md">
                  <Icon className="size-5" />
                </span>
                <span className="rounded-full bg-[#714B67]/8 px-2 py-0.5 text-[10.5px] font-semibold text-[#5e3e56]">{f.tag}</span>
              </div>
              <div className="mt-3 text-[15px] font-semibold text-ink">{f.title}</div>
              <p className="mt-1 text-[12.5px] leading-relaxed text-slate-600">{f.desc}</p>
              <div className="mt-3 flex items-center gap-1 text-[12.5px] font-semibold text-[#5e3e56]">
                ลองเลย <ArrowRight className="size-3.5" />
              </div>
            </>
          );
          return f.href.startsWith("#") ? (
            <a key={f.title} href={f.href} className="kim-tile block p-4">
              {inner}
            </a>
          ) : (
            <Link key={f.title} href={f.href} className="kim-tile block p-4">
              {inner}
            </Link>
          );
        })}
      </div>

      <section id="do" className="kim-tile mt-5 p-4 sm:p-5">
        <div className="flex items-center gap-2">
          <Wand2 className="size-4 text-[#714B67]" />
          <h2 className="text-[15px] font-semibold text-ink">ลองสั่ง KIM ให้ทำงาน</h2>
        </div>
        <p className="mt-1 text-[12.5px] text-slate-500">KIM จะเตรียมเอกสารเป็นการ์ดให้ตรวจ แก้จำนวนได้ แล้วค่อยกดยืนยัน ระบบจะสร้างเอกสารจริงและส่งเข้าคิวอนุมัติตามสิทธิ์</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-2">
          {TRY.map((q) => (
            <button key={q} onClick={() => askAssistant(q)} className="glass-chip flex cursor-pointer items-center gap-2 rounded-xl px-3.5 py-2.5 text-left text-[13px] font-medium text-[#5e3e56] transition active:scale-[0.99]">
              <Sparkles className="size-3.5 shrink-0" />
              {q}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
