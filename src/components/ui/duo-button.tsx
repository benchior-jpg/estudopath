import * as React from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-brand text-white border-brand-edge hover:bg-brand-hover",
  secondary: "bg-info text-white border-info-edge hover:bg-info-hover",
  danger: "bg-danger text-white border-danger-edge hover:bg-danger-hover",
  outline: "bg-surface text-ink-2 border-2 border-line hover:bg-subtle",
  locked: "bg-line text-mute border-line-strong cursor-not-allowed",
} as const;

const sizes = {
  sm: "h-10 px-4 text-sm",
  md: "h-12 px-6 text-base",
  lg: "h-14 px-8 text-lg",
} as const;

export type DuoButtonVariant = keyof typeof variants;

export interface DuoButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: DuoButtonVariant;
  size?: keyof typeof sizes;
}

export function DuoButton({
  variant = "primary",
  size = "md",
  className,
  disabled,
  type = "button",
  ...props
}: DuoButtonProps) {
  const isLocked = variant === "locked";
  return (
    <button
      type={type}
      disabled={disabled || isLocked}
      className={cn(
        "inline-flex select-none items-center justify-center gap-2 rounded-2xl border-b-4 font-extrabold uppercase tracking-wide transition-all outline-none",
        "focus-visible:ring-4 focus-visible:ring-info/40",
        !isLocked && "active:translate-y-1 active:border-b-0",
        "disabled:pointer-events-none",
        disabled && !isLocked && "opacity-50",
        variants[variant],
        sizes[size],
        className,
      )}
      {...props}
    />
  );
}
