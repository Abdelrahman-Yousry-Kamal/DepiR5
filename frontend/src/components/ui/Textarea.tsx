import { forwardRef, type TextareaHTMLAttributes } from "react";

interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  error?: string;
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, id, className = "", ...props }, ref) => {
    const textareaId = id ?? props.name;
    return (
      <div className="space-y-1.5">
        {label && (
          <label htmlFor={textareaId} className="block text-[13px] font-medium text-ink">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          className={`block w-full rounded-[8px] border bg-white px-3 py-2 text-[14px] text-ink placeholder:text-[#86999D] transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20 ${
            error ? "border-[#E3B1AC]" : "border-[#AFC4C0]"
          } ${className}`}
          {...props}
        />
        {error && <p className="text-xs text-[#B3261E] font-medium">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
