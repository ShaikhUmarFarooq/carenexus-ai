import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return (
    <input
      className={cn(
        "min-h-11 w-full rounded-xl border border-muted-foreground bg-white px-3.5 text-base text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:bg-mist aria-invalid:border-error",
        className,
      )}
      {...props}
    />
  );
}
