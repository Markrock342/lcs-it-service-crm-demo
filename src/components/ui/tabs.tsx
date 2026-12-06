"use client";
import * as React from "react";
import * as TabsPrimitive from "@radix-ui/react-tabs";
import { cn } from "@/lib/utils";
import { txNode } from "@/lib/terms";

export const Tabs = TabsPrimitive.Root;
export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  return <TabsPrimitive.List className={cn("flex max-w-full items-end gap-0.5 overflow-x-auto border-b border-hairline", className)} {...props} />;
}
export function TabsTrigger({ className, children, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "relative -mb-px inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-t-[3px] border border-transparent px-3.5 py-2 text-[13px] text-[#017e84] transition-colors hover:border-b-hairline hover:bg-[#f9fafb] data-[state=active]:border-hairline data-[state=active]:border-b-white data-[state=active]:bg-white data-[state=active]:text-ink [&_svg]:size-3.5",
        className,
      )}
      {...props}
    >
      {React.Children.map(children, txNode)}
    </TabsPrimitive.Trigger>
  );
}
export function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn("mt-3 focus-visible:outline-none", className)} {...props} />;
}
