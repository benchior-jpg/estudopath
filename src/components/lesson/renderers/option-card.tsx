import { cn } from "@/lib/utils";

export type OptionStatus = "idle" | "selected" | "correct" | "wrong" | "dimmed";

const STYLES: Record<OptionStatus, string> = {
  idle: "border-line bg-surface text-ink-2 hover:bg-subtle",
  selected: "border-info-line bg-info-soft text-info-edge",
  correct: "border-success-line bg-success-soft text-success-ink",
  wrong: "border-danger-line bg-danger-soft text-danger-edge animate-shake",
  dimmed: "border-line bg-surface text-mute opacity-60",
};

export function OptionCard({
  shortcut,
  status,
  disabled,
  onClick,
  className,
  children,
}: {
  shortcut?: number;
  status: OptionStatus;
  disabled?: boolean;
  onClick: () => void;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={status === "selected"}
      className={cn(
        "flex w-full items-center gap-3 rounded-2xl border-2 border-b-4 p-3 text-left text-base font-bold transition-colors active:translate-y-0.5 active:border-b-2 disabled:active:translate-y-0 disabled:active:border-b-4 sm:p-4",
        STYLES[status],
        className,
      )}
    >
      {shortcut !== undefined && (
        <kbd
          className={cn(
            "flex size-7 shrink-0 items-center justify-center rounded-lg border-2 text-sm font-extrabold",
            status === "idle" || status === "dimmed" ? "border-line text-mute" : "border-current",
          )}
        >
          {shortcut}
        </kbd>
      )}
      <span className="flex-1">{children}</span>
    </button>
  );
}
