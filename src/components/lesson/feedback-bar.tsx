"use client";

import { BookOpen, CheckCircle2, Flame, XCircle } from "lucide-react";
import { DuoButton } from "@/components/ui/duo-button";
import { canCheck, currentQuestion, useLessonStore } from "@/stores/lesson-store";
import { cn } from "@/lib/utils";
import { correctAnswerText } from "./types";

/** Barra inferior: "Verificar" durante a resposta; sobe verde/vermelha no feedback. */
export function FeedbackBar() {
  const state = useLessonStore();
  const q = currentQuestion(state);
  if (!q) return null;

  if (state.phase === "answering") {
    const isMatch = q.type === "match_pairs";
    return (
      <footer className="border-t-2 border-line">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4 px-4 py-5">
          <p className="hidden text-sm font-bold text-mute sm:block">
            {isMatch ? "Conecte todos os pares" : "Atalhos: 1–4 escolhem · Enter verifica · Esc sai"}
          </p>
          {!isMatch && (
            <DuoButton size="lg" className="w-full sm:ml-auto sm:w-44" disabled={!canCheck(state)} onClick={state.check}>
              Verificar
            </DuoButton>
          )}
        </div>
      </footer>
    );
  }

  if (state.phase !== "feedback") return null;
  const ok = state.lastCorrect;

  return (
    <footer className={cn("animate-slide-up", ok ? "bg-success-soft" : "bg-danger-soft")} role="status" aria-live="assertive">
      <div className="mx-auto flex max-w-3xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-end">
        <div className={cn("flex-1 space-y-1.5", ok ? "text-success-ink" : "text-danger-edge")}>
          <p className="flex items-center gap-2 text-2xl font-black">
            {ok ? <CheckCircle2 className="size-8" /> : <XCircle className="size-8" />}
            {ok ? "Muito bem!" : state.rescue ? "Incorreto: o resgate recomeça" : "Incorreto (-1 coração)"}
            {ok && !state.rescue && state.combo >= 3 && (
              <span className="flex animate-pop items-center gap-1 rounded-full bg-streak px-2.5 py-0.5 text-sm text-white">
                <Flame className="size-4 fill-white" /> Combo x{state.combo}
              </span>
            )}
          </p>
          {!ok && (
            <p className="font-bold">
              Resposta correta: <span className="font-extrabold">{correctAnswerText(q)}</span>
            </p>
          )}
          {q.explanation && <p className="font-semibold">{q.explanation}</p>}
          {q.sourceReference && (
            <p className="flex items-center gap-1.5 text-sm font-bold opacity-80">
              <BookOpen className="size-4" /> {q.sourceReference}
            </p>
          )}
        </div>
        <DuoButton size="lg" variant={ok ? "primary" : "danger"} className="w-full sm:w-44" onClick={state.next} autoFocus>
          Continuar
        </DuoButton>
      </div>
    </footer>
  );
}
