"use client";
import * as React from "react";
import * as AD from "@radix-ui/react-alert-dialog";
import { Button } from "./button";

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmText = "ยืนยัน",
  destructive,
  onConfirm,
  children,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  title: string;
  description?: React.ReactNode;
  confirmText?: string;
  destructive?: boolean;
  onConfirm: () => void | boolean;
  children?: React.ReactNode;
}) {
  return (
    <AD.Root open={open} onOpenChange={onOpenChange}>
      <AD.Portal>
        <AD.Overlay className="fixed inset-0 z-50 bg-black/40" />
        <AD.Content className="fixed left-1/2 top-[8vh] z-50 w-[calc(100%-1.5rem)] max-w-lg -translate-x-1/2 rounded-[4px] border border-hairline bg-white shadow-[0_10px_30px_rgba(0,0,0,0.25)]">
          <div className="border-b border-hairline px-4 py-3">
            <AD.Title className="text-[17px] font-medium text-[#111827]">{title}</AD.Title>
          </div>
          <div className="px-4 py-4">
            <AD.Description asChild>
              <div className="text-[13.5px] text-slate-700">{description}</div>
            </AD.Description>
            {children && <div className="mt-3">{children}</div>}
          </div>
          <div className="flex flex-row-reverse justify-end gap-2 border-t border-hairline px-4 py-3">
            <AD.Cancel asChild>
              <Button variant="outline">ยกเลิก</Button>
            </AD.Cancel>
            <Button
              variant={destructive ? "destructive" : "default"}
              onClick={() => {
                const r = onConfirm();
                if (r !== false) onOpenChange(false);
              }}
            >
              {confirmText}
            </Button>
          </div>
        </AD.Content>
      </AD.Portal>
    </AD.Root>
  );
}
