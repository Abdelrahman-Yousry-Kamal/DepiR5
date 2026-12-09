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
    "inline-flex items-center justify-center gap-1.5 font-semibold rounded-[10px] transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap active:translate-y-[0.5px]";

  const variants: Record<NonNullable<ButtonProps["variant"]>, string> = {
    primary: "bg-brand-700 text-white hover:bg-brand-800 border border-brand-700",
    secondary:
      "bg-white text-brand-700 border border-sage hover:bg-brand-50 hover:border-brand-600/40",
    danger:
      "bg-white text-[#B3261E] border border-[#E3B1AC] hover:bg-[#FBE0DD]/60",
    ghost: "bg-transparent text-brand-700 hover:bg-brand-50",
  };

  const sizes: Record<NonNullable<ButtonProps["size"]>, string> = {
    sm: "text-[13px] px-3 h-8",
    md: "text-[14px] px-4 h-10",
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
