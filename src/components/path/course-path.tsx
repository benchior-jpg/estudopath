"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, Medal, Timer, Unlock } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { DuoButton } from "@/components/ui/duo-button";
import type { CourseMap, MapLesson } from "@/lib/db/queries";
import { cn } from "@/lib/utils";
import { LessonNode, type NodeState } from "./lesson-node";
import { UNIT_COLORS } from "./unit-colors";

/** Deslocamentos horizontais (px) que formam o zig-zag suave. */
const OFFSETS = [0, 44, 72, 44, 0, -44, -72, -44];

const MASTERY = [
  { label: "Em progresso", className: "bg-white/25 text-white" },
  { label: "Bronze", className: "bg-[#cd7f32] text-white" },
  { label: "Prata", className: "bg-[#c0c7d1] text-[#334155]" },
  { label: "Ouro", className: "bg-gold text-[#5c4300]" },
] as const;

export function CoursePath({ course }: { course: CourseMap }) {
  const router = useRouter();
  const [freeAccess, setFreeAccess] = useState(false);
  const [selected, setSelected] = useState<{ lesson: MapLesson; state: NodeState; color: number } | null>(null);

  // A lição atual é a primeira não concluída; as seguintes ficam bloqueadas.
  const states = new Map<number, NodeState>();
  let foundCurrent = false;
  for (const l of course.units.flatMap((u) => u.lessons)) {
    if (l.completed) states.set(l.id, "completed");
    else if (!foundCurrent) {
      states.set(l.id, "current");
      foundCurrent = true;
    } else states.set(l.id, "locked");
  }

  const canStart = selected && (selected.state !== "locked" || freeAccess);
  const allLessons = course.units.flatMap((u) => u.lessons);
  const done = allLessons.filter((l) => l.completed).length;
  const pct = allLessons.length ? Math.round((done / allLessons.length) * 100) : 0;

  return (
    <>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <div className="flex min-w-48 flex-1 items-center gap-3" title="Progresso geral">
          <div className="h-4 flex-1 overflow-hidden rounded-full bg-line">
            <div className="h-full rounded-full bg-brand transition-all" style={{ width: `${pct}%` }} />
          </div>
          <span className="text-sm font-extrabold tabular-nums text-mute">
            {done}/{allLessons.length}
          </span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={freeAccess}
          onClick={() => setFreeAccess((v) => !v)}
          className={cn(
            "ml-auto flex items-center gap-2 rounded-xl border-2 border-b-4 px-3 py-1.5 text-sm font-extrabold transition-colors",
            freeAccess ? "border-info-line bg-info-soft text-info" : "border-line text-soft hover:bg-subtle",
          )}
        >
          {freeAccess ? <Unlock className="size-4" /> : <Lock className="size-4" />}
          Modo Acesso Livre {freeAccess ? "ligado" : "desligado"}
        </button>
      </div>

      <div className="mt-4 space-y-10">
        {course.units.map((unit, unitIndex) => {
          const color = unitIndex % UNIT_COLORS.length;
          const palette = UNIT_COLORS[color];
          const mastery = MASTERY[Math.min(3, Math.max(0, unit.masteryLevel))];
          const canSprint = unit.lessons.some((l) => l.completed);
          return (
            <section key={unit.id}>
              <header className={cn("rounded-2xl border-b-4 p-4 text-white", palette.bg, palette.border)}>
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold uppercase opacity-80">Unidade {unitIndex + 1}</p>
                    <h2 className="text-xl font-black">{unit.title}</h2>
                  </div>
                  <span
                    className={cn("flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-black uppercase", mastery.className)}
                    title={unit.masteryLevel > 0 ? `Maestria ${mastery.label}: média de ${unit.bestAccuracy}%` : "Conclua todas as lições para ganhar um selo"}
                  >
                    <Medal className="size-4" /> {mastery.label}
                  </span>
                </div>
                {unit.description && <p className="mt-1 text-sm font-semibold opacity-90">{unit.description}</p>}
                {canSprint && (
                  <Link
                    href={`/trilha/${course.id}/sprint?unidade=${unit.id}`}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl border-b-4 border-black/20 bg-white/20 px-3 py-1.5 text-sm font-black uppercase tracking-wide transition-colors hover:bg-white/30 active:translate-y-0.5 active:border-b-2"
                  >
                    <Timer className="size-4" /> Desafio Relâmpago (60s)
                  </Link>
                )}
              </header>

              <ol className="mt-14 flex flex-col items-center gap-14">
                {unit.lessons.map((lesson, i) => {
                  const state = states.get(lesson.id) ?? "locked";
                  return (
                    <li key={lesson.id} style={{ transform: `translateX(${OFFSETS[i % OFFSETS.length]}px)` }}>
                      <LessonNode
                        lesson={lesson}
                        state={state}
                        color={color}
                        unlocked={freeAccess}
                        onClick={() => setSelected({ lesson, state, color })}
                      />
                    </li>
                  );
                })}
              </ol>
            </section>
          );
        })}
      </div>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="gap-3 rounded-2xl p-6">
          {selected && (
            <>
              <DialogTitle className="pr-6 text-xl font-extrabold text-ink">{selected.lesson.title}</DialogTitle>
              <DialogDescription className="text-base text-soft">
                {selected.lesson.summary ?? "Sem resumo disponível."}
              </DialogDescription>
              {selected.lesson.bestAccuracy !== null && (
                <p className="text-sm font-bold text-brand">
                  Melhor precisão: {Math.round(selected.lesson.bestAccuracy * 100)}%
                </p>
              )}
              {!canStart && (
                <p className="text-sm font-bold text-mute">
                  Conclua as lições anteriores ou ligue o Acesso Livre para pular até aqui.
                </p>
              )}
              <DuoButton
                variant={canStart ? (UNIT_COLORS[selected.color].button) : "locked"}
                className="w-full"
                onClick={() => router.push(`/licao/${selected.lesson.id}`)}
              >
                {selected.state === "completed" ? "Praticar de novo" : "Iniciar Lição"}
              </DuoButton>
            </>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
