"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2, RotateCcw } from "lucide-react";
import { DuoButton } from "@/components/ui/duo-button";
import { REVIEW_BASE_XP } from "@/lib/xp";
import { LessonPlayer } from "./lesson-player";
import type { PlayLesson, PlayQuestion } from "./types";

type DueResponse = { count: number; estimatedMinutes: number; items: { question: PlayQuestion; courseTitle: string }[] };

/** Busca a fila FSRS vencida e a joga no mesmo player das lições. */
export function ReviewSession({ courseId }: { courseId?: number }) {
  const [data, setData] = useState<DueResponse | null>(null);
  const [error, setError] = useState(false);
  const [lesson, setLesson] = useState<PlayLesson | null>(null);
  const exitHref = courseId ? `/trilha/${courseId}` : "/";

  useEffect(() => {
    fetch(`/api/reviews/due${courseId ? `?courseId=${courseId}` : ""}`)
      .then((res) => (res.ok ? (res.json() as Promise<DueResponse>) : Promise.reject()))
      .then(setData)
      .catch(() => setError(true));
  }, [courseId]);

  if (lesson) return <LessonPlayer lesson={lesson} />;

  if (error) {
    return (
      <Shell>
        <p className="font-bold text-danger-edge">Não foi possível carregar a fila de revisão.</p>
      </Shell>
    );
  }
  if (!data) {
    return (
      <Shell>
        <Loader2 className="size-10 animate-spin text-info" />
      </Shell>
    );
  }
  if (data.count === 0) {
    return (
      <Shell>
        <CheckCircle2 className="size-16 text-brand" />
        <h1 className="text-2xl font-black text-ink">Tudo em dia!</h1>
        <p className="text-soft">Nenhum conceito para revisar agora. Conclua lições para alimentar a revisão espaçada.</p>
        <Link href={exitHref} className="font-extrabold uppercase text-info hover:underline">
          Voltar
        </Link>
      </Shell>
    );
  }

  const courseTitles = [...new Set(data.items.map((i) => i.courseTitle))];
  const start = () =>
    setLesson({
      id: 0,
      kind: "review",
      title: courseId ? `Revisão: ${courseTitles[0]}` : "Revisão do Dia",
      xpReward: REVIEW_BASE_XP,
      exitHref,
      questions: data.items.map((i) => i.question),
    });

  return (
    <Shell>
      <RotateCcw className="size-16 text-info" />
      <h1 className="text-2xl font-black text-ink">Revisão do Dia</h1>
      <p className="text-soft">
        <span className="font-extrabold text-info">{data.count}</span>{" "}
        {data.count === 1 ? "conceito vencido" : "conceitos vencidos"}
        {data.count > data.items.length && ` · esta sessão traz os ${data.items.length} mais urgentes`}
        {` · cerca de ${data.estimatedMinutes} min`}
      </p>
      <p className="text-sm font-bold text-mute">{courseTitles.join(" · ")}</p>
      <DuoButton size="lg" className="w-full" onClick={start}>
        Começar revisão
      </DuoButton>
    </Shell>
  );
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-4 px-4 py-12 text-center">
      {children}
    </main>
  );
}
