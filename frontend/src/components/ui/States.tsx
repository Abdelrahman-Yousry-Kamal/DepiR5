import type { ReactNode } from "react";
import { AlertTriangle, Inbox } from "lucide-react";
import { Button } from "./Button";

export function LoadingState({ label = "Loading..." }: { label?: string }) {
  return (
    <div className="flex items-center justify-center py-12 text-sm text-muted gap-2.5">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-sage border-t-brand-700" />
      <span>{label}</span>
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4">
      <div className="h-10 w-10 rounded-full border border-sage bg-brand-50 flex items-center justify-center text-brand-700 mb-3">
        <Inbox className="h-4 w-4" />
      </div>
      <h3 className="font-display text-sm font-bold text-brand-800">{title}</h3>
      <p className="text-[13px] text-muted mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function ErrorState({
  message = "Something went wrong while loading data.",
  onRetry,
}: {
  message?: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-10 px-4 border border-[#E3B1AC] bg-[#FBE0DD]/40 rounded-[10px]">
      <AlertTriangle className="h-5 w-5 text-[#B3261E] mb-2" />
      <p className="text-sm font-medium text-ink">{message}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} className="mt-3">
          Retry
        </Button>
      )}
    </div>
  );
}
