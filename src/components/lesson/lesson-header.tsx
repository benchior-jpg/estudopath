"use client";

import { Heart, X } from "lucide-react";
import { useLessonStore } from "@/stores/lesson-store";

export function LessonHeader({ onExit }: { onExit: () => void }) {
  const total = useLessonStore((s) => s.lesson?.questions.length ?? 1);
  const solved = useLessonStore((s) => s.solved.length);
  const hearts = useLessonStore((s) => s.hearts);
  const combo = useLessonStore((s) => s.combo);
  const pct = Math.round((solved / total) * 100);

  return (
    <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 pt-5 pb-2">
      <button
        type="button"
        onClick={onExit}
        className="rounded-lg p-1 text-mute transition-colors hover:text-soft"
        aria-label="Sair da lição (Esc)"
        title="Sair (Esc)"
      >
        <X className="size-7" strokeWidth={2.5} />
      </button>
      <div
        className="relative h-4 flex-1 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="h-full rounded-full bg-brand transition-[width] duration-500 ease-out"
          style={{ width: `${pct}%` }}
        >
          <div className="mx-2 mt-1 h-1 rounded-full bg-white/30" />
        </div>
      </div>
      {combo >= 2 && (
        <span className="hidden animate-pop text-sm font-black text-streak sm:inline">Combo x{combo}</span>
      )}
      <span className="flex items-center gap-1 text-lg font-black text-danger" aria-label={`${hearts} vidas`}>
        <Heart className="size-6 fill-danger" />
        {hearts}
      </span>
    </header>
  );
}
