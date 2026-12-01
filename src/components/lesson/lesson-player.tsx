"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { HeartCrack, LifeBuoy, Loader2, RotateCcw } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DuoButton } from "@/components/ui/duo-button";
import {
  playCorrect,
  playHeartLost,
  playHeartRecovered,
  playSelect,
  playWrong,
} from "@/lib/audio/sound-effects";
import { canCheck, currentQuestion, RESCUE_STREAK, useLessonStore } from "@/stores/lesson-store";
import { FeedbackBar } from "./feedback-bar";
import { LessonComplete } from "./lesson-complete";
import { LessonHeader } from "./lesson-header";
import { ClozeQuestion } from "./renderers/ClozeQuestion";
import { MatchPairsQuestion } from "./renderers/MatchPairsQuestion";
import { MultipleChoiceQuestion } from "./renderers/MultipleChoiceQuestion";
import { OrderStepsQuestion } from "./renderers/OrderStepsQuestion";
import { TrueFalseQuestion } from "./renderers/TrueFalseQuestion";
import type { PlayLesson, PlayQuestion } from "./types";

const TYPE_LABEL: Record<PlayQuestion["type"], string> = {
  multiple_choice: "Escolha a resposta correta",
  true_false: "Verdadeiro ou falso?",
  cloze: "Complete a lacuna",
  order_steps: "Coloque na ordem correta",
  match_pairs: "Conecte os pares",
};

/** Traduz a tecla numérica (1-based) na ação do tipo de questão atual. */
function pressNumber(n: number) {
  const store = useLessonStore.getState();
  const q = currentQuestion(store);
  if (!q || store.phase !== "answering") return;
  switch (q.type) {
    case "multiple_choice":
    case "cloze":
      if (n > q.options.length) return;
      store.select(n - 1);
      break;
    case "true_false":
      if (n > 2) return;
      store.select(n - 1);
      break;
    case "order_steps":
      if (n > q.itemsInCorrectOrder.length) return;
      store.togglePick(n - 1);
      break;
    case "match_pairs": {
      const count = q.pairs.length;
      if (n <= count) store.selectMatch("left", n - 1);
      else if (n <= count * 2) store.selectMatch("right", n - count - 1);
      else return;
      break;
    }
  }
  playSelect();
}

/** Sons de acerto, erro, coração perdido e coração resgatado, a partir das transições do store. */
function useLessonSounds() {
  useEffect(
    () =>
      useLessonStore.subscribe((s, prev) => {
        if (!s.lesson || s.lesson !== prev.lesson) return; // init/reset: sem som
        if (s.phase === "feedback" && prev.phase === "answering") {
          if (s.lastCorrect) playCorrect(s.rescue ? 1 : s.combo);
          else if (s.hearts < prev.hearts) playHeartLost();
          else playWrong();
        }
        if (s.heartsRecovered > prev.heartsRecovered) playHeartRecovered();
      }),
    [],
  );
}

export function LessonPlayer({ lesson }: { lesson: PlayLesson }) {
  const router = useRouter();
  const [exitOpen, setExitOpen] = useState(false);
  const init = useLessonStore((s) => s.init);
  const reset = useLessonStore((s) => s.reset);
  const ready = useLessonStore((s) => s.lesson?.id === lesson.id && s.lesson.kind === lesson.kind);
  const phase = useLessonStore((s) => s.phase);
  const position = useLessonStore((s) => s.position);
  const rescue = useLessonStore((s) => s.rescue);
  const question = useLessonStore(currentQuestion);
  const isRetry = !rescue && position >= lesson.questions.length;
  useLessonSounds();

  // router.refresh() recria o objeto `lesson`; só reinicia a sessão se for outra lição.
  useEffect(() => {
    const current = useLessonStore.getState().lesson;
    if (current?.id !== lesson.id || current.kind !== lesson.kind) init(lesson);
  }, [lesson, init]);
  useEffect(() => () => reset(), [reset]);

  const exit = () => router.push(lesson.exitHref);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (exitOpen || e.ctrlKey || e.metaKey || e.altKey) return; // o diálogo trata o próprio Esc
      const store = useLessonStore.getState();
      if (store.phase === "complete" || store.phase === "out_of_hearts") return; // telas próprias
      if (e.key === "Escape") {
        e.preventDefault();
        setExitOpen(true);
      } else if (e.key === "Enter") {
        e.preventDefault();
        if (store.phase === "feedback") store.next();
        else if (canCheck(store)) store.check();
      } else if (/^[1-9]$/.test(e.key)) {
        e.preventDefault();
        pressNumber(Number(e.key));
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exitOpen]);

  return (
    <div className="safe-top safe-bottom fixed inset-0 z-40 flex flex-col bg-surface">
      {!ready ? (
        <div className="flex flex-1 items-center justify-center">
          <Loader2 className="size-10 animate-spin text-brand" />
        </div>
      ) : phase === "complete" ? (
        <LessonComplete />
      ) : (
        <>
          <LessonHeader onExit={() => setExitOpen(true)} />
          <main className="flex-1 overflow-y-auto">
            {question && (
              <div key={`${rescue ? `r${rescue.pos}` : position}-${question.id}`} className="mx-auto w-full max-w-2xl animate-pop px-4 py-6 sm:py-10">
                {rescue && (
                  <p className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-danger-soft px-2.5 py-1 text-sm font-extrabold uppercase text-danger-edge">
                    <LifeBuoy className="size-4" /> Resgate de coração: {rescue.streak}/{RESCUE_STREAK} acertos seguidos
                  </p>
                )}
                {isRetry && (
                  <p className="mb-3 inline-flex items-center gap-1.5 rounded-lg bg-streak-soft px-2.5 py-1 text-sm font-extrabold uppercase text-streak-edge">
                    <RotateCcw className="size-4" /> Refazer erros desta sessão
                  </p>
                )}
                <p className="text-sm font-extrabold uppercase text-mute">{TYPE_LABEL[question.type]}</p>
                <h1 className="mt-1 mb-6 text-2xl font-black text-ink">{question.prompt}</h1>
                <QuestionBody question={question} />
              </div>
            )}
          </main>
          <FeedbackBar />
        </>
      )}

      <OutOfHeartsDialog open={ready && phase === "out_of_hearts"} onExit={exit} />

      <Dialog open={exitOpen} onOpenChange={setExitOpen}>
        <DialogContent showCloseButton={false} className="gap-4 rounded-2xl p-6 text-center">
          <DialogTitle className="text-xl font-extrabold text-ink">
            {lesson.kind === "review" ? "Sair da revisão?" : "Sair da lição?"}
          </DialogTitle>
          <DialogDescription className="text-base text-soft">O progresso desta sessão será perdido.</DialogDescription>
          <DuoButton onClick={() => setExitOpen(false)}>Continuar estudando</DuoButton>
          <DuoButton variant="outline" onClick={exit} className="text-danger-edge">
            Sair
          </DuoButton>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function QuestionBody({ question }: { question: PlayQuestion }) {
  switch (question.type) {
    case "multiple_choice":
      return <MultipleChoiceQuestion question={question} />;
    case "true_false":
      return <TrueFalseQuestion question={question} />;
    case "cloze":
      return <ClozeQuestion question={question} />;
    case "order_steps":
      return <OrderStepsQuestion question={question} />;
    case "match_pairs":
      return <MatchPairsQuestion question={question} />;
  }
}

/** Modo Resgate de Corações: 2 perguntas rápidas recuperam 1 coração e a lição continua de onde parou. */
function OutOfHeartsDialog({ open, onExit }: { open: boolean; onExit: () => void }) {
  const startRescue = useLessonStore((s) => s.startRescue);
  const restart = useLessonStore((s) => s.restart);

  return (
    <Dialog open={open} onOpenChange={() => {}} disablePointerDismissal>
      <DialogContent showCloseButton={false} className="items-center gap-4 rounded-2xl p-6 text-center">
        <HeartCrack className="mx-auto size-16 animate-pop text-danger" />
        <DialogTitle className="text-2xl font-black text-ink">Seus corações acabaram!</DialogTitle>
        <DialogDescription className="text-base text-soft">
          Acerte {RESCUE_STREAK} perguntas rápidas seguidas para resgatar 1 coração e continuar exatamente de onde parou.
        </DialogDescription>
        <DuoButton className="w-full" onClick={startRescue}>
          <LifeBuoy className="size-5" /> Resgatar 1 coração ({RESCUE_STREAK} perguntas rápidas)
        </DuoButton>
        <DuoButton variant="outline" className="w-full" onClick={restart}>
          Reiniciar lição
        </DuoButton>
        <button type="button" onClick={onExit} className="text-sm font-extrabold uppercase text-mute hover:text-soft">
          Sair
        </button>
      </DialogContent>
    </Dialog>
  );
}
