"use client";
import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

export function DialogContent({ className, children, title, description, size = "md", footer }: { className?: string; children: React.ReactNode; title: React.ReactNode; description?: React.ReactNode; size?: "sm" | "md" | "lg" | "xl"; footer?: React.ReactNode }) {
  const w = { sm: "max-w-md", md: "max-w-xl", lg: "max-w-3xl", xl: "max-w-5xl" }[size];
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="lcs-fade fixed inset-0 z-50 bg-[#1b1119]/35 backdrop-blur-[2px]" />
      <DialogPrimitive.Content
        className={cn(
          "fixed left-1/2 top-[6vh] z-50 flex max-h-[88vh] w-[calc(100%-1.5rem)] -translate-x-1/2 flex-col rounded-xl border border-black/[0.08] bg-white shadow-[0_24px_60px_-12px_rgba(27,17,25,0.35)] focus:outline-none lcs-pop overflow-hidden",
          w,
          className,
        )}
      >
        <div className="flex items-center justify-between gap-4 border-b border-hairline bg-white px-4 py-3" data-slot="modal-header">
          <DialogPrimitive.Title className="text-[17px] font-medium text-[#111827]">{title}</DialogPrimitive.Title>
          <DialogPrimitive.Close className="cursor-pointer rounded-[3px] p-1 text-slate-500 hover:bg-[#e7e9ed] hover:text-ink" aria-label="ปิด">
            <X className="size-4" />
          </DialogPrimitive.Close>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-4">
          {description ? <DialogPrimitive.Description className="mb-3 text-[13px] text-slate-600">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">dialog</DialogPrimitive.Description>}
          {children}
        </div>
        {footer && (
          // Odoo: footer buttons sit on the LEFT with the primary action first
          <div className="flex flex-row-reverse flex-wrap items-center justify-end gap-2 border-t border-hairline bg-white px-4 py-3" data-slot="modal-footer">
            {footer}
          </div>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function Sheet({ open, onOpenChange, title, description, children, footer, width = "max-w-xl" }: { open: boolean; onOpenChange: (o: boolean) => void; title: React.ReactNode; description?: React.ReactNode; children: React.ReactNode; footer?: React.ReactNode; width?: string }) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="lcs-fade fixed inset-0 z-50 bg-[#1b1119]/30 backdrop-blur-[2px]" />
        <DialogPrimitive.Content className={cn("lcs-slide fixed inset-y-0 right-0 z-50 flex w-full flex-col border-l border-slate-200 bg-white shadow-2xl focus:outline-none", width)}>
          <div className="flex items-start justify-between gap-4 border-b border-hairline px-5 py-3.5">
            <div>
              <DialogPrimitive.Title className="text-[15px] font-semibold tracking-tight text-ink">{title}</DialogPrimitive.Title>
              {description ? <DialogPrimitive.Description className="mt-0.5 text-xs text-slate-500">{description}</DialogPrimitive.Description> : <DialogPrimitive.Description className="sr-only">panel</DialogPrimitive.Description>}
            </div>
            <DialogPrimitive.Close className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700" aria-label="ปิด">
              <X className="size-4" />
            </DialogPrimitive.Close>
          </div>
          <div className="flex-1 overflow-y-auto">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-3">{footer}</div>}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
