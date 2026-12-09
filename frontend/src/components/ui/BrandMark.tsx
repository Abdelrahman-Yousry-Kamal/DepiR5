interface BrandMarkProps {
  variant?: "light" | "dark";
  roleTag?: string;
  size?: "sm" | "md";
}

export function BrandMark({
  variant = "light",
  roleTag,
  size = "md",
}: BrandMarkProps) {
  const ringClass =
    size === "sm" ? "h-[18px] w-[18px] border-[4px]" : "h-[22px] w-[22px] border-[5px]";
  const ringColors =
    variant === "dark"
      ? "border-white border-r-[#3FD0A5]"
      : "border-brand-700 border-r-[#3FD0A5]";
  const textColor = variant === "dark" ? "text-white" : "text-brand-700";

  return (
    <span className="inline-flex items-center gap-2 font-display font-bold tracking-[-0.02em]">
      <span
        className={`inline-block rounded-full shrink-0 transition-transform duration-200 group-hover:scale-105 ${ringClass} ${ringColors}`}
        aria-hidden="true"
      />
      <span className={`${size === "sm" ? "text-base" : "text-[19px]"} leading-none ${textColor}`}>
        Carepoint
      </span>
      {roleTag && (
        <span className="text-[10px] font-sans font-semibold uppercase tracking-[0.06em] text-muted bg-brand-50 border border-sage px-1.5 py-0.5 rounded-full">
          {roleTag}
        </span>
      )}
    </span>
  );
}
