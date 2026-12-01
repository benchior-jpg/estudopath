"use client";

import { Check, X } from "lucide-react";
import { playSelect } from "@/lib/audio/sound-effects";
import { useLessonStore } from "@/stores/lesson-store";
import { cn } from "@/lib/utils";
import type { PlayQuestion } from "../types";

export function TrueFalseQuestion({ question }: { question: Extract<PlayQuestion, { type: "true_false" }> }) {
  const selected = useLessonStore((s) => s.selected);
  const phase = useLessonStore((s) => s.phase);
  const select = useLessonStore((s) => s.select);
  const revealed = phase !== "answering";
  const correctIndex = question.correctAnswer ? 0 : 1;

  const options = [
    { label: "Verdadeiro", icon: Check, idle: "border-success-line text-success-ink" },
    { label: "Falso", icon: X, idle: "border-danger-line text-danger-edge" },
  ];

  return (
    <div className="grid grid-cols-2 gap-4">
      {options.map(({ label, icon: Icon, idle }, i) => {
        const status = !revealed
          ? selected === i
            ? "border-info-line bg-info-soft text-info-edge"
            : cn("bg-surface hover:bg-subtle", idle)
          : i === correctIndex
            ? "border-success-line bg-success-soft text-success-ink"
            : i === selected
              ? "animate-shake border-danger-line bg-danger-soft text-danger-edge"
              : "border-line text-mute opacity-60";
        return (
          <button
            key={label}
            type="button"
            disabled={revealed}
            onClick={() => {
              playSelect();
              select(i);
            }}
            aria-pressed={selected === i}
            className={cn(
              "relative flex h-36 flex-col items-center justify-center gap-2 rounded-3xl border-2 border-b-[6px] text-lg font-black uppercase transition-colors active:translate-y-1 active:border-b-2 sm:h-44",
              status,
            )}
          >
            <kbd className="absolute top-3 left-3 flex size-7 items-center justify-center rounded-lg border-2 border-current text-sm">
              {i + 1}
            </kbd>
            <Icon className="size-12" strokeWidth={3} />
            {label}
          </button>
        );
      })}
    </div>
  );
}
