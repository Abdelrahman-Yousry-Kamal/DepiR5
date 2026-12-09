export interface KpiItem {
  label: string;
  value: string | number;
  hint?: string;
}

export function KpiStrip({ items }: { items: KpiItem[] }) {
  const colsClass =
    items.length === 4 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-1 sm:grid-cols-3";

  return (
    <div
      className={`grid ${colsClass} gap-px bg-sage border border-sage rounded-[10px] overflow-hidden shadow-card`}
    >
      {items.map((item) => (
        <div key={item.label} className="bg-white px-4 py-4">
          <p className="text-xs font-medium text-muted">{item.label}</p>
          <p className="font-display text-[28px] font-bold text-brand-800 leading-tight mt-1 tabular-nums">
            {item.value}
          </p>
          {item.hint && <p className="text-xs text-muted mt-0.5 tabular-nums">{item.hint}</p>}
        </div>
      ))}
    </div>
  );
}
