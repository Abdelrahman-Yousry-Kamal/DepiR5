import { forwardRef, type InputHTMLAttributes } from "react";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className = "", ...props }, ref) => {
    const inputId = id ?? props.name;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={inputId} className="block text-[13px] font-medium text-ink">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          className={`block w-full rounded-[8px] border bg-white px-3 h-10 text-[14px] text-ink placeholder:text-[#86999D] transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 disabled:bg-canvas disabled:text-muted ${
            error
              ? "border-[#E3B1AC] focus:border-[#B3261E] focus:ring-[#B3261E]/20"
              : "border-[#AFC4C0]"
          } ${className}`}
          {...props}
        />
        {hint && !error && <p className="text-xs text-muted">{hint}</p>}
        {error && <p className="text-xs text-[#B3261E] font-medium">{error}</p>}
      </div>
    );
  }
);
Input.displayName = "Input";
