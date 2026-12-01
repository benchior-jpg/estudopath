"use client";

import { useLessonStore } from "@/stores/lesson-store";
import { cn } from "@/lib/utils";
import { ChoiceOptions } from "./MultipleChoiceQuestion";
import type { PlayQuestion } from "../types";

export function ClozeQuestion({ question }: { question: Extract<PlayQuestion, { type: "cloze" }> }) {
  const selected = useLessonStore((s) => s.selected);
  const phase = useLessonStore((s) => s.phase);
  const lastCorrect = useLessonStore((s) => s.lastCorrect);

  const [before, ...rest] = question.sentenceWithBlank.split("___");
  const after = rest.join("___");
  const filled = selected !== null ? question.options[selected] : null;

  return (
    <div className="space-y-6">
      <p className="rounded-2xl border-2 border-line p-5 text-xl leading-relaxed font-bold text-ink">
        {before}
        <span
          className={cn(
            "mx-1 inline-block min-w-24 rounded-xl border-2 border-b-4 px-3 py-0.5 text-center align-baseline transition-colors",
            !filled && "border-dashed border-mute text-transparent",
            filled && phase === "answering" && "animate-pop border-info-line bg-info-soft text-info-edge",
            filled && phase !== "answering" && lastCorrect && "border-success-line bg-success-soft text-success-ink",
            filled && phase !== "answering" && !lastCorrect && "border-danger-line bg-danger-soft text-danger-edge",
          )}
        >
          {filled ?? "____"}
        </span>
        {after}
      </p>
      <ChoiceOptions question={question} />
    </div>
  );
}
