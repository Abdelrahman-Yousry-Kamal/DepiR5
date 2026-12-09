import type { ReactNode } from "react";

type BadgeTone = "neutral" | "success" | "warning" | "danger" | "info";

interface BadgeProps {
  tone?: BadgeTone;
  dot?: boolean;
  children: ReactNode;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[#EEF5F4] text-[#5B6E72]",
  success: "bg-[#DDF3E7] text-[#1E7A4F]",
  warning: "bg-[#FCEFCB] text-[#8A5A00]",
  danger: "bg-[#FBE0DD] text-[#B3261E]",
  info: "bg-[#D5E8E6] text-[#124E57]",
};

const DOT_CLASSES: Record<BadgeTone, string> = {
  neutral: "bg-[#5B6E72]",
  success: "bg-[#1E7A4F]",
  warning: "bg-[#8A5A00]",
  danger: "bg-[#B3261E]",
  info: "bg-[#124E57]",
};

export function Badge({ tone = "neutral", dot = true, children }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize leading-4 ${TONE_CLASSES[tone]}`}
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
