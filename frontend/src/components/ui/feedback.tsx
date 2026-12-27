import { CircleAlert, Inbox } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-block animate-pulse rounded-lg bg-line", className)} />;
}

type Message = { title: string; children: ReactNode };

export function ErrorState({ title, children }: Message) {
  return (
    <div role="alert" className="flex items-start gap-3 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-sm leading-6 text-red-950">
      <CircleAlert className="mt-0.5 size-5 shrink-0 text-error" aria-hidden />
      <div><strong>{title}</strong> {children}</div>
    </div>
  );
}

export function EmptyState({ title, children }: Message) {
  return (
    <div className="rounded-2xl border border-dashed border-line bg-white p-6 text-center">
      <Inbox className="mx-auto mb-3 text-primary" aria-hidden />
      <h3 className="font-display font-bold text-forest">{title}</h3>
      <div className="mt-1 text-sm text-muted-foreground">{children}</div>
    </div>
  );
}

const tones = {
  success: "bg-[#e9f8f1] text-[#12603e] [&_i]:bg-success",
  error: "bg-red-50 text-red-800 [&_i]:bg-error",
  neutral: "bg-slate-100 text-slate-700 [&_i]:bg-slate-500",
};

export function StatusIndicator({ tone, children }: { tone: keyof typeof tones; children: ReactNode }) {
  return (
    <span className={cn("inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-[13px] font-semibold", tones[tone])}>
      <i aria-hidden className="size-[7px] rounded-full" />{children}
    </span>
  );
}
