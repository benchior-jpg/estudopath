"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import confetti from "canvas-confetti";
import { CalendarClock, Clock, Flame, Target, Trophy, Zap } from "lucide-react";
import { DuoButton } from "@/components/ui/duo-button";
import { playLessonComplete, playQuestComplete } from "@/lib/audio/sound-effects";
import type { DailyQuest } from "@/lib/gamification/quests";
import type { XpBreakdown } from "@/lib/xp";
import { useLessonStore } from "@/stores/lesson-store";

type ReviewResult = { questionId: number; prompt: string; nextReviewDays: number };

/** Resposta de /api/lessons/[id]/complete e /api/reviews/submit (valores calculados no servidor). */
type CompleteResponse = {
  xp: number;
  xpBreakdown: XpBreakdown;
  accuracy: number;
  maxCombo: number;
  reviews?: ReviewResult[];
  results?: ReviewResult[];
  quests?: DailyQuest[];
  completedQuests: DailyQuest[];
  bonusXp: number;
};

function formatDuration(ms: number) {
  const total = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

export function prefersReducedMotion(): boolean {
  return (
    document.documentElement.dataset.reducedMotion === "true" ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

export function celebrate() {
  if (prefersReducedMotion()) return;
  confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
  setTimeout(() => confetti({ particleCount: 80, angle: 60, spread: 60, origin: { x: 0 } }), 250);
  setTimeout(() => confetti({ particleCount: 80, angle: 120, spread: 60, origin: { x: 1 } }), 400);
}

const days = (n: number) => (n === 1 ? "amanhã" : `em ${n} dias`);

export function LessonComplete() {
  const router = useRouter();
  const lesson = useLessonStore((s) => s.lesson)!;
  const { startedAt, finishedAt, attempts } = useLessonStore();
  const [save, setSave] = useState<"saving" | "saved" | "error">("saving");
  const [result, setResult] = useState<CompleteResponse | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const isReview = lesson.kind === "review";
  const posted = useRef(false);

  const persist = useCallback(async () => {
    setSave("saving");
    setErrorMessage(null);
    try {
      const res = await fetch(isReview ? "/api/reviews/submit" : `/api/lessons/${lesson.id}/complete`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ attempts }),
      });
      const body = (await res.json().catch(() => null)) as (CompleteResponse & { error?: string }) | null;
      if (!res.ok || !body) throw new Error(body?.error ?? "Não foi possível salvar o progresso.");
      setResult(body);
      setSave("saved");
      if (body.completedQuests.length > 0) setTimeout(playQuestComplete, 1200);
      router.refresh(); // atualiza XP/streak/missões da navbar
    } catch (e) {
      setErrorMessage(e instanceof Error ? e.message : "Não foi possível salvar o progresso.");
      setSave("error");
    }
  }, [isReview, lesson.id, attempts, router]);

  useEffect(() => {
    if (posted.current) return;
    posted.current = true;
    void persist();
    playLessonComplete();
    celebrate();
  }, [persist]);

  const goToPath = useCallback(() => router.push(lesson.exitHref), [router, lesson.exitHref]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && save !== "saving") {
        e.preventDefault();
        goToPath();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goToPath, save]);

  const reviews = result?.results ?? result?.reviews ?? [];

  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 overflow-y-auto px-4 py-10 text-center">
      <h1 className="animate-pop text-3xl font-black text-gold">{isReview ? "Revisão concluída!" : "Lição concluída!"}</h1>
      <p className="font-bold text-soft">{lesson.title}</p>

      <div className="grid w-full grid-cols-2 gap-3 sm:grid-cols-4">
        <StatBox tone="gold" label="XP ganho" icon={<Zap className="size-5 fill-current" />}>
          {result ? result.xp : "…"}
        </StatBox>
        <StatBox tone="brand" label="Precisão" icon={<Target className="size-5" />}>
          {result ? `${Math.round(result.accuracy * 100)}%` : "…"}
        </StatBox>
        <StatBox tone="streak" label="Maior combo" icon={<Flame className="size-5 fill-current" />}>
          {result ? result.maxCombo : "…"}
        </StatBox>
        <StatBox tone="info" label="Tempo" icon={<Clock className="size-5" />}>
          {formatDuration(finishedAt - startedAt)}
        </StatBox>
      </div>

      {result && (result.xpBreakdown.combo > 0 || result.xpBreakdown.perfect > 0) && (
        <p className="text-sm font-bold text-gold-edge">
          {result.xpBreakdown.base} base
          {result.xpBreakdown.combo > 0 && ` + ${result.xpBreakdown.combo} combo`}
          {result.xpBreakdown.perfect > 0 && ` + ${result.xpBreakdown.perfect} lição perfeita`}
        </p>
      )}

      {result?.quests && result.quests.length > 0 && (
        <div className="w-full space-y-2 text-left">
          <p className="flex items-center gap-1.5 text-sm font-extrabold uppercase text-mute">
            <Trophy className="size-4" /> Missões do dia
            {result.bonusXp > 0 && <span className="ml-auto text-gold-edge">+{result.bonusXp} XP de missões</span>}
          </p>
          {result.quests.map((q) => {
            const justDone = result.completedQuests.some((c) => c.id === q.id);
            return (
              <div key={q.id} className={`rounded-xl border-2 p-2.5 ${justDone ? "animate-pop border-gold bg-streak-soft" : "border-line"}`}>
                <div className="flex justify-between text-sm font-bold text-ink">
                  <span>{q.title}</span>
                  <span className="tabular-nums text-soft">
                    {q.currentValue}/{q.targetValue}
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-line">
                  <div className="h-full rounded-full bg-gold" style={{ width: `${Math.round((q.currentValue / q.targetValue) * 100)}%` }} />
                </div>
              </div>
            );
          })}
        </div>
      )}

      {isReview && reviews.length > 0 && (
        <div className="w-full text-left">
          <p className="mb-2 flex items-center gap-1.5 text-sm font-extrabold uppercase text-mute">
            <CalendarClock className="size-4" /> Próximas revisões
          </p>
          <div className="max-h-64 overflow-y-auto rounded-2xl border-2 border-line">
            <table className="w-full text-sm">
              <thead className="bg-subtle text-xs uppercase text-mute">
                <tr>
                  <th className="px-3 py-2 text-left">Item revisado</th>
                  <th className="px-3 py-2 text-right">Volta</th>
                </tr>
              </thead>
              <tbody className="divide-y-2 divide-line">
                {reviews.map((r) => (
                  <tr key={r.questionId}>
                    <td className="px-3 py-2 font-bold text-ink">
                      <span className="line-clamp-2">{r.prompt}</span>
                    </td>
                    <td className="px-3 py-2 text-right">
                      <span className="whitespace-nowrap rounded-lg bg-info-soft px-2 py-0.5 font-extrabold text-info">
                        {days(r.nextReviewDays)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {save === "saving" && <p className="text-sm font-bold text-mute">Salvando progresso...</p>}
      {save === "error" && (
        <div className="space-y-2">
          <p className="text-sm font-bold text-danger-edge">{errorMessage}</p>
          <DuoButton variant="outline" size="sm" onClick={persist}>
            Tentar de novo
          </DuoButton>
        </div>
      )}

      <DuoButton size="lg" className="w-full" disabled={save === "saving"} onClick={goToPath}>
        Continuar
      </DuoButton>
    </div>
  );
}

const TONES = {
  gold: { border: "border-gold", head: "bg-gold", text: "text-gold-edge" },
  brand: { border: "border-brand", head: "bg-brand", text: "text-brand" },
  streak: { border: "border-streak", head: "bg-streak", text: "text-streak" },
  info: { border: "border-info", head: "bg-info", text: "text-info" },
} as const;

function StatBox({
  tone,
  label,
  icon,
  children,
}: {
  tone: keyof typeof TONES;
  label: string;
  icon: React.ReactNode;
  children: React.ReactNode;
}) {
  const t = TONES[tone];
  return (
    <div className={`animate-pop overflow-hidden rounded-2xl border-2 ${t.border}`}>
      <p className={`py-1 text-xs font-black uppercase text-white ${t.head}`}>{label}</p>
      <div className={`flex flex-col items-center gap-1 bg-surface p-3 text-xl font-black ${t.text}`}>
        {icon}
        <span>{children}</span>
      </div>
    </div>
  );
}
