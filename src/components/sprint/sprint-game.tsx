"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Flame, Timer, Trophy, X, Zap } from "lucide-react";
import { celebrate } from "@/components/lesson/lesson-complete";
import type { PlayQuestion } from "@/components/lesson/types";
import { DuoButton } from "@/components/ui/duo-button";
import { playCorrect, playQuestComplete, playSprintTick, playTap, playWrong } from "@/lib/audio/sound-effects";
import type { SprintData } from "@/lib/db/sprint";
import { cn } from "@/lib/utils";

const DURATION_S = 60;
/** Tempo do flash verde/vermelho antes da próxima questão. */
const FEEDBACK_MS = 350;

type Attempt = { questionId: number; isCorrect: boolean; responseTimeMs: number };
type Result = {
  score: number;
  xp: number;
  maxCombo: number;
  previousBest: number;
  newBest: boolean;
  completedQuests: { id: number; title: string }[];
  bonusXp: number;
};

/** Opções exibidas e índice correto de cada tipo rápido. */
function choicesOf(q: PlayQuestion): { options: string[]; correct: number } {
  switch (q.type) {
    case "multiple_choice":
      return { options: q.options, correct: q.correctIndex };
    case "cloze":
      return { options: q.options, correct: q.options.indexOf(q.correctAnswer) };
    case "true_false":
      return { options: ["Verdadeiro", "Falso"], correct: q.correctAnswer ? 0 : 1 };
    default:
      return { options: [], correct: -1 };
  }
}

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function SprintGame({ data, bestScore }: { data: SprintData; bestScore: number }) {
  const router = useRouter();
  const exitHref = `/trilha/${data.courseId}`;
  const [phase, setPhase] = useState<"intro" | "playing" | "saving" | "done" | "error">("intro");
  const [order, setOrder] = useState<PlayQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [remaining, setRemaining] = useState(DURATION_S);
  const [flash, setFlash] = useState<{ picked: number; ok: boolean } | null>(null);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const attempts = useRef<Attempt[]>([]);
  const shownAt = useRef(0);

  const question = order.length ? order[index % order.length] : null;

  function start() {
    playTap();
    attempts.current = [];
    setOrder(shuffle(data.questions));
    setIndex(0);
    setScore(0);
    setCombo(0);
    setRemaining(DURATION_S);
    setResult(null);
    setFlash(null);
    shownAt.current = Date.now();
    setPhase("playing");
  }

  const finish = useCallback(async () => {
    setPhase("saving");
    try {
      const res = await fetch("/api/sprint/complete", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ unitId: data.unitId, attempts: attempts.current }),
      });
      const body = (await res.json().catch(() => null)) as (Result & { error?: string }) | null;
      if (!res.ok || !body) throw new Error(body?.error ?? "Não foi possível salvar o desafio.");
      setResult(body);
      setPhase("done");
      if (body.newBest && body.score > 0) celebrate();
      if (body.completedQuests.length > 0) setTimeout(playQuestComplete, 600);
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Não foi possível salvar o desafio.");
      setPhase("error");
    }
  }, [data.unitId, router]);

  // Cronômetro regressivo pelo relógio (não acumula atraso); tique sonoro nos últimos 10 segundos.
  useEffect(() => {
    if (phase !== "playing") return;
    const deadline = Date.now() + DURATION_S * 1000;
    let last = DURATION_S;
    const timer = setInterval(() => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (left === last) return;
      last = left;
      setRemaining(left);
      if (left > 0 && left <= 10) playSprintTick();
      if (left === 0) {
        clearInterval(timer);
        void finish();
      }
    }, 200);
    return () => clearInterval(timer);
  }, [phase, finish]);

  const answer = useCallback(
    (picked: number) => {
      if (phase !== "playing" || !question || flash) return;
      const { correct } = choicesOf(question);
      const ok = picked === correct;
      attempts.current.push({
        questionId: question.id,
        isCorrect: ok,
        responseTimeMs: Math.max(0, Date.now() - shownAt.current),
      });
      const nextCombo = ok ? combo + 1 : 0;
      setCombo(nextCombo);
      if (ok) {
        setScore((s) => s + 1);
        playCorrect(nextCombo);
      } else {
        playWrong();
      }
      setFlash({ picked, ok });
      setTimeout(() => {
        setFlash(null);
        setIndex((i) => i + 1);
        shownAt.current = Date.now();
      }, FEEDBACK_MS);
    },
    [phase, question, flash, combo],
  );

  useEffect(() => {
    if (phase !== "playing") return;
    const onKey = (e: KeyboardEvent) => {
      if (/^[1-4]$/.test(e.key)) {
        e.preventDefault();
        const n = Number(e.key) - 1;
        if (question && n < choicesOf(question).options.length) answer(n);
      } else if (e.key === "Escape") {
        router.push(exitHref);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase, question, answer, router, exitHref]);

  if (data.questions.length === 0) {
    return (
      <Shell>
        <p className="font-bold text-soft">Esta unidade não tem questões rápidas para o desafio.</p>
        <DuoButton variant="outline" onClick={() => router.push(exitHref)}>
          Voltar à trilha
        </DuoButton>
      </Shell>
    );
  }

  if (phase === "intro") {
    return (
      <Shell>
        <Timer className="size-16 text-streak" />
        <h1 className="text-3xl font-black text-ink">Desafio Relâmpago</h1>
        <p className="font-bold text-soft">{data.unitTitle}</p>
        <p className="text-soft">
          Responda o máximo de questões em {DURATION_S} segundos. Cada acerto vale XP; teclas 1–4 respondem.
        </p>
        <p className="flex items-center gap-1.5 font-extrabold text-gold-edge">
          <Trophy className="size-5" /> Recorde: {bestScore}
        </p>
        <DuoButton size="lg" className="w-full" onClick={start}>
          Começar
        </DuoButton>
        <button type="button" onClick={() => router.push(exitHref)} className="text-sm font-extrabold uppercase text-mute hover:text-soft">
          Voltar
        </button>
      </Shell>
    );
  }

  if (phase === "saving" || phase === "done" || phase === "error") {
    return (
      <Shell>
        <h1 className="animate-pop text-3xl font-black text-streak">Tempo esgotado!</h1>
        <div className="grid w-full grid-cols-3 gap-3">
          <Stat label="Acertos" value={score} icon={<Check className="size-5" />} className="text-brand" />
          <Stat label="XP" value={result ? result.xp : "…"} icon={<Zap className="size-5 fill-current" />} className="text-gold-edge" />
          <Stat label="Combo" value={result ? result.maxCombo : "…"} icon={<Flame className="size-5 fill-current" />} className="text-streak" />
        </div>
        {result && (
          <p className={cn("text-lg font-black", result.newBest ? "text-gold-edge" : "text-soft")}>
            {result.newBest
              ? `Novo recorde! (antes: ${result.previousBest})`
              : `Recorde: ${result.previousBest} · faltaram ${result.previousBest - result.score + 1} para superar`}
          </p>
        )}
        {result && result.completedQuests.length > 0 && (
          <p className="font-bold text-gold-edge">
            Missão concluída: {result.completedQuests.map((q) => q.title).join(", ")} (+{result.bonusXp} XP)
          </p>
        )}
        {phase === "saving" && <p className="text-sm font-bold text-mute">Salvando resultado...</p>}
        {phase === "error" && (
          <div className="space-y-2">
            <p className="text-sm font-bold text-danger-edge">{error}</p>
            <DuoButton variant="outline" size="sm" onClick={finish}>
              Tentar de novo
            </DuoButton>
          </div>
        )}
        <DuoButton size="lg" className="w-full" disabled={phase === "saving"} onClick={start}>
          Jogar de novo
        </DuoButton>
        <DuoButton variant="outline" className="w-full" disabled={phase === "saving"} onClick={() => router.push(exitHref)}>
          Voltar à trilha
        </DuoButton>
      </Shell>
    );
  }

  const { options, correct } = choicesOf(question!);
  const urgent = remaining <= 10;

  return (
    <div className="safe-top safe-bottom fixed inset-0 z-40 flex flex-col bg-surface">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 pt-5 pb-2">
        <button type="button" onClick={() => router.push(exitHref)} aria-label="Sair do desafio (Esc)" className="rounded-lg p-1 text-mute hover:text-soft">
          <X className="size-7" strokeWidth={2.5} />
        </button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={remaining} aria-valuemin={0} aria-valuemax={DURATION_S}>
          <div
            className={cn("h-full rounded-full transition-[width] duration-1000 ease-linear", urgent ? "bg-danger" : "bg-streak")}
            style={{ width: `${(remaining / DURATION_S) * 100}%` }}
          />
        </div>
        <span className={cn("w-12 text-right text-xl font-black tabular-nums", urgent ? "animate-pulse text-danger" : "text-streak")}>
          {remaining}s
        </span>
        <span className="flex items-center gap-1 text-lg font-black text-brand">
          <Check className="size-5" /> {score}
        </span>
      </header>

      <main className="flex-1 overflow-y-auto">
        <div key={index} className="mx-auto w-full max-w-2xl animate-pop px-4 py-6">
          {combo >= 3 && (
            <span className="mb-3 inline-flex items-center gap-1 rounded-full bg-streak px-2.5 py-0.5 text-sm font-black text-white">
              <Flame className="size-4 fill-white" /> Combo x{combo}
            </span>
          )}
          <h1 className="mb-6 text-2xl font-black text-ink">
            {question!.type === "cloze" ? question!.sentenceWithBlank : question!.prompt}
          </h1>
          <div className={cn("grid gap-3", options.length === 2 ? "grid-cols-2" : "sm:grid-cols-2")}>
            {options.map((option, i) => {
              const state = !flash ? "idle" : i === correct ? "correct" : i === flash.picked ? "wrong" : "dimmed";
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => answer(i)}
                  disabled={!!flash}
                  className={cn(
                    "flex items-center gap-3 rounded-2xl border-2 border-b-4 p-4 text-left text-base font-bold transition-colors active:translate-y-0.5 active:border-b-2",
                    state === "idle" && "border-line bg-surface text-ink-2 hover:bg-subtle",
                    state === "correct" && "border-success-line bg-success-soft text-success-ink",
                    state === "wrong" && "animate-shake border-danger-line bg-danger-soft text-danger-edge",
                    state === "dimmed" && "border-line text-mute opacity-60",
                  )}
                >
                  <kbd className="flex size-7 shrink-0 items-center justify-center rounded-lg border-2 border-current text-sm">{i + 1}</kbd>
                  {option}
                </button>
              );
            })}
          </div>
        </div>
      </main>
    </div>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">{children}</main>
  );
}

function Stat({ label, value, icon, className }: { label: string; value: React.ReactNode; icon: React.ReactNode; className: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-1 rounded-2xl border-2 border-line p-3 font-black", className)}>
      {icon}
      <span className="text-2xl">{value}</span>
      <span className="text-xs uppercase text-mute">{label}</span>
    </div>
  );
}
