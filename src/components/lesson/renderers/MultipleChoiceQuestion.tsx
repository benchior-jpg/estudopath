"use client";

import { playSelect } from "@/lib/audio/sound-effects";
import { useLessonStore } from "@/stores/lesson-store";
import type { PlayQuestion } from "../types";
import { OptionCard, type OptionStatus } from "./option-card";

type ChoiceQuestion = Extract<PlayQuestion, { type: "multiple_choice" | "cloze" }>;

/** Opções numeradas 1–4. Usado por multiple_choice e pelas opções do cloze. */
export function ChoiceOptions({ question }: { question: ChoiceQuestion }) {
  const selected = useLessonStore((s) => s.selected);
  const phase = useLessonStore((s) => s.phase);
  const select = useLessonStore((s) => s.select);
  const revealed = phase !== "answering";
  const correctIndex =
    question.type === "multiple_choice" ? question.correctIndex : question.options.indexOf(question.correctAnswer);

  const statusOf = (i: number): OptionStatus => {
    if (!revealed) return selected === i ? "selected" : "idle";
    if (i === correctIndex) return "correct";
    if (i === selected) return "wrong";
    return "dimmed";
  };

  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {question.options.map((option, i) => (
        <OptionCard key={i} shortcut={i + 1} status={statusOf(i)} disabled={revealed} onClick={() => {
            playSelect();
            select(i);
          }}>
          {option}
        </OptionCard>
      ))}
    </div>
  );
}

export function MultipleChoiceQuestion({ question }: { question: Extract<PlayQuestion, { type: "multiple_choice" }> }) {
  return <ChoiceOptions question={question} />;
}
