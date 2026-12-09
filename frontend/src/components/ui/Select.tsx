import { forwardRef, type SelectHTMLAttributes } from "react";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, error, id, className = "", children, ...props }, ref) => {
    const selectId = id ?? props.name;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={selectId} className="block text-[13px] font-medium text-ink">
            {label}
          </label>
        )}
        <select
          ref={ref}
          id={selectId}
          className={`block w-full rounded-[8px] border bg-white px-3 h-10 text-[14px] text-ink transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:bg-canvas ${
            error ? "border-[#E3B1AC]" : "border-[#AFC4C0]"
          } ${className}`}
          {...props}
        >
          {children}
        </select>
        {error && <p className="text-xs text-[#B3261E] font-medium">{error}</p>}
      </div>
    );
  }
);
Select.displayName = "Select";
