import type { ReactNode } from "react";

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-100/80 text-slate-700 border-slate-200",
  success: "bg-emerald-50/90 text-emerald-700 border-emerald-200/90",
  warning: "bg-amber-50/90 text-amber-800 border-amber-200/90",
  danger: "bg-red-50/90 text-red-700 border-red-200/90",
  info: "bg-brand-50 text-brand-700 border-brand-200/80",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-slate-500",
  success: "bg-emerald-600",
  warning: "bg-amber-600",
  danger: "bg-red-600",
  info: "bg-brand-700",
};

export function Badge({ tone = "neutral", dot = true, children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-[11px] font-medium border capitalize leading-4 ${TONE_CLASSES[tone]}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full shrink-0 ${DOT_CLASSES[tone]}`} />}
      <span>{children}</span>
    </span>
  );
}

export function statusTone(status: string): BadgeTone {
  switch (status) {
    case "confirmed":
    case "approved":
    case "active":
      return "success";
    case "pending":
      return "warning";
    case "completed":
      return "info";
    case "cancelled":
    case "rejected":
    case "inactive":
      return "danger";
    default:
      return "neutral";
  }
}
