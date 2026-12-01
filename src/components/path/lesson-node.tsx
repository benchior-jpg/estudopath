import { Lock, Star } from "lucide-react";
import type { MapLesson } from "@/lib/db/queries";
import { cn } from "@/lib/utils";
import { UNIT_COLORS } from "./unit-colors";

export type NodeState = "completed" | "current" | "locked";

export function LessonNode({
  lesson,
  state,
  color,
  unlocked,
  onClick,
}: {
  lesson: MapLesson;
  state: NodeState;
  color: number;
  unlocked: boolean;
  onClick: () => void;
}) {
  const palette = UNIT_COLORS[color];
  const looksLocked = state === "locked" && !unlocked;

  return (
    <div className="relative flex flex-col items-center">
      {state === "current" && (
        <span
          className={cn(
            "absolute -top-11 left-1/2 z-10 animate-float whitespace-nowrap rounded-xl border-2 border-line bg-surface px-3 py-1.5 text-sm font-black uppercase tracking-wide",
            palette.text,
          )}
        >
          Começar
          <span className="absolute -bottom-[7px] left-1/2 size-3 -translate-x-1/2 rotate-45 border-r-2 border-b-2 border-line bg-surface" />
        </span>
      )}
      <button
        type="button"
        onClick={onClick}
        aria-label={`${lesson.title} (${state === "completed" ? "concluída" : state === "current" ? "atual" : "bloqueada"})`}
        className={cn(
          "relative flex size-[72px] items-center justify-center rounded-full border-b-[6px] transition-transform active:translate-y-1 active:border-b-2",
          state === "completed" && "border-gold-edge bg-gold text-white",
          state === "current" && cn(palette.node, "text-white ring-8", palette.ring),
          state === "locked" && (looksLocked ? "border-line-strong bg-line text-mute" : cn(palette.node, "text-white opacity-70")),
        )}
      >
        {state === "current" && <span className={cn("absolute inset-0 animate-ping rounded-full opacity-30", palette.bg)} />}
        {looksLocked ? (
          <Lock className="size-7" strokeWidth={2.5} />
        ) : (
          <Star className={cn("size-8", state === "completed" ? "fill-white" : "fill-white/90")} strokeWidth={2} />
        )}
      </button>
      <span className="mt-2 max-w-36 text-center text-xs font-extrabold text-soft">{lesson.title}</span>
      {state === "completed" && lesson.bestAccuracy !== null && (
        <span className="text-xs font-black text-gold-edge">{Math.round(lesson.bestAccuracy * 100)}%</span>
      )}
    </div>
  );
}
