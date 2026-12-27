import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const button = cva(
  "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 text-sm font-semibold transition-[background-color,color,box-shadow,transform] duration-150 active:scale-[.98] disabled:cursor-wait disabled:opacity-70 [&_svg]:size-[17px]",
  {
    variants: {
      variant: {
        primary: "bg-primary text-white shadow-sm hover:bg-forest",
        outline: "border border-line bg-white text-forest shadow-xs hover:border-primary/50 hover:bg-mist",
        ghost: "text-primary hover:bg-mist",
      },
    },
    defaultVariants: { variant: "primary" },
  },
);

type Props = ComponentProps<"button"> & VariantProps<typeof button> & { asChild?: boolean };

export function Button({ asChild, variant, type = "button", className, ...props }: Props) {
  const Element = asChild ? Slot : "button";
  return <Element {...(!asChild && { type })} className={cn(button({ variant }), className)} {...props} />;
}
