import * as React from "react";
import { cn } from "@/lib/utils";

const variants = {
  primary: "bg-[#58CC02] text-white border-[#46A302] hover:bg-[#61D80A]",
  secondary: "bg-[#1CB0F6] text-white border-[#1899D6] hover:bg-[#2BB8F7]",
  danger: "bg-[#FF4B4B] text-white border-[#EA2B2B] hover:bg-[#FF5C5C]",
  outline: "bg-white text-[#4B4B4B] border-2 border-[#E5E5E5] hover:bg-[#F7F7F7]",
  locked: "bg-[#E5E5E5] text-[#AFAFAF] border-[#CECECE] cursor-not-allowed",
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
        "focus-visible:ring-4 focus-visible:ring-[#1CB0F6]/40",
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
