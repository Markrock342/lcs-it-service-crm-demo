"use client";
import * as React from "react";
import * as AD from "@radix-ui/react-alert-dialog";
import { AlertTriangle } from "lucide-react";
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
        <AD.Overlay className="fixed inset-0 z-50 bg-slate-900/40" />
        <AD.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-1.5rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border border-slate-200 bg-white p-5 shadow-xl">
          <div className="flex gap-3">
            <div className={destructive ? "flex size-9 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600" : "flex size-9 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600"}>
              <AlertTriangle className="size-4" />
            </div>
            <div className="min-w-0 flex-1">
              <AD.Title className="text-base font-semibold text-slate-900">{title}</AD.Title>
              <AD.Description asChild>
                <div className="mt-1 text-sm text-slate-600">{description}</div>
              </AD.Description>
              {children && <div className="mt-3">{children}</div>}
            </div>
          </div>
          <div className="mt-5 flex justify-end gap-2">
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
