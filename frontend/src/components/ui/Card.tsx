import type { ReactNode } from "react";

export function Card({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={`bg-white border border-sage rounded-[10px] shadow-card ${className}`}>
      {children}
    </div>
  );
}

export function CardHeader({
  title,
  description,
  action,
}: {
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="px-4 py-3.5 border-b border-brand-50 flex items-center justify-between gap-4">
      <div className="min-w-0">
        <h2 className="font-display text-[15px] font-bold text-brand-800 tracking-[-0.015em]">
          {title}
        </h2>
        {description && <p className="text-xs text-muted mt-0.5">{description}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
