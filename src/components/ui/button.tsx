import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";
import { txNode } from "@/lib/terms";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg text-[13px] font-medium transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-blue-600/25 disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0 cursor-pointer",
  {
    variants: {
      variant: {
        default: "bg-blue-600 text-white shadow-[0_1px_2px_rgba(22,28,39,0.3),inset_0_1px_0_rgba(255,255,255,0.08)] hover:bg-blue-700",
        secondary: "border border-hairline bg-white text-ink shadow-[0_1px_2px_rgba(22,28,39,0.05)] hover:border-blue-300 hover:bg-blue-50",
        outline: "border border-hairline bg-white text-ink shadow-[0_1px_2px_rgba(22,28,39,0.05)] hover:border-blue-300 hover:bg-blue-50",
        ghost: "text-slate-600 hover:bg-paper-2 hover:text-ink",
        destructive: "bg-[#d44c59] text-white hover:bg-[#b83c48]",
        success: "bg-blue-600 text-white hover:bg-blue-700",
        warning: "bg-amber-400 text-ink hover:bg-amber-500",
        link: "text-link underline-offset-4 hover:underline px-0",
      },
      size: {
        default: "h-8 px-3",
        sm: "h-8 px-2.5 text-[13px]",
        xs: "h-7 px-2 text-xs",
        lg: "h-10 px-5",
        icon: "h-9 w-9",
        "icon-sm": "h-8 w-8",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement>, VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(({ className, variant, size, asChild = false, children, ...props }, ref) => {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props}>
      {asChild ? children : React.Children.map(children, txNode)}
    </Comp>
  );
});
Button.displayName = "Button";
export { Button, buttonVariants };
