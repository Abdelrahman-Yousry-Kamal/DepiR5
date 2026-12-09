export interface PillTabOption<T extends string> {
  label: string;
  value: T;
}

export function PillTabs<T extends string>({
  options,
  value,
  onChange,
}: {
  options: readonly PillTabOption<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <div className="inline-flex flex-wrap gap-1 bg-brand-50 p-1 rounded-full border border-sage/70">
      {options.map((tab) => {
        const active = tab.value === value;
        return (
          <button
            key={tab.label}
            type="button"
            onClick={() => onChange(tab.value)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all duration-150 ${
              active
                ? "bg-white text-brand-700 shadow-control"
                : "text-muted hover:text-ink"
            }`}
          >
            {tab.label}
          </button>
        );
      })}
    </div>
  );
}
