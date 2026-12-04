import type { ButtonHTMLAttributes } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "danger" | "ghost";
  size?: "sm" | "md";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className = "",
  children,
  ...props
}: ButtonProps) {
  const base =
    "inline-flex items-center justify-center gap-1.5 font-medium rounded-md transition-colors duration-100 focus:outline-none focus:ring-2 focus:ring-brand-700/20 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap active:translate-y-[0.5px]";

  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary:
      "bg-brand-700 text-white hover:bg-brand-800 border border-brand-800/20 shadow-control",
    secondary:
      "bg-white text-slate-700 border border-slate-300/90 hover:bg-slate-50 hover:text-slate-900 shadow-control",
    danger:
      "bg-white text-red-700 border border-red-200 hover:bg-red-50 hover:border-red-300 shadow-control",
    ghost: "bg-transparent text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "text-xs px-2.5 h-7",
    md: "text-[13px] px-3.5 h-9",
  };

  return (
    <button
      disabled={disabled || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && (
        <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current border-t-transparent" />
      )}
      {children}
    </button>
  );
}
