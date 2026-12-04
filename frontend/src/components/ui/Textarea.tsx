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
          <label htmlFor={textareaId} className="block text-xs font-medium text-slate-700">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          id={textareaId}
          className={`block w-full rounded-md border bg-white px-3 py-2 text-[13px] text-slate-900 placeholder:text-slate-400 shadow-[0_1px_2px_rgba(16,24,40,0.03)] transition-colors focus:border-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-700/15 ${
            error ? "border-red-300" : "border-slate-300/90"
          } ${className}`}
          {...props}
        />
        {error && <p className="text-[11px] text-red-600 font-medium">{error}</p>}
      </div>
    );
  }
);
Textarea.displayName = "Textarea";
