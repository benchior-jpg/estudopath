import { type Card, createEmptyCard, fsrs, generatorParameters, type Grade, Rating, type State } from "ts-fsrs";
import type { db } from "@/lib/db";
import { reviewCards } from "@/lib/db/schema";

/**
 * Parâmetros padrão do FSRS com retenção desejada de 90%.
 * Sem passos curtos (minutos): o app agenda em dias inteiros, então uma questão
 * acertada numa lição nunca "vence" de novo minutos depois.
 */
const scheduler = fsrs(generatorParameters({ request_retention: 0.9, enable_short_term: false }));

const DAY_MS = 86_400_000;

/** Avaliação automática pelo acerto e tempo de resposta; o aluno não precisa se autoavaliar. */
export function computeAutoRating(isCorrect: boolean, responseTimeMs: number): Grade {
  if (!isCorrect) return Rating.Again;
  if (responseTimeMs < 4500) return Rating.Easy;
  if (responseTimeMs <= 11000) return Rating.Good;
  return Rating.Hard;
}

type ReviewCardRow = typeof reviewCards.$inferSelect;
export type ReviewCardFields = Omit<typeof reviewCards.$inferInsert, "id" | "questionId">;

function toCard(row: ReviewCardRow): Card {
  return {
    ...createEmptyCard(row.dueAt),
    due: row.dueAt,
    stability: row.stability,
    difficulty: row.difficulty,
    scheduled_days: row.scheduledDays,
    reps: row.reps,
    lapses: row.lapses,
    state: row.state as State,
    last_review: row.lastReviewAt ?? undefined,
  };
}

/** Aplica o rating ao card atual (ou a um card novo) e devolve as colunas prontas para `reviewCards`. */
export function scheduleReview(current: ReviewCardRow | null, rating: Grade, now = new Date()): ReviewCardFields {
  const { card } = scheduler.next(current ? toCard(current) : createEmptyCard(now), now, rating);
  const elapsedDays = current?.lastReviewAt
    ? Math.max(0, Math.floor((now.getTime() - current.lastReviewAt.getTime()) / DAY_MS))
    : 0;
  return {
    dueAt: card.due,
    stability: card.stability,
    difficulty: card.difficulty,
    elapsedDays,
    scheduledDays: card.scheduled_days,
    reps: card.reps,
    lapses: card.lapses,
    state: card.state,
    lastReviewAt: now,
  };
}

/** Dias inteiros até a próxima revisão (mínimo 1). */
export function daysUntil(due: Date, now = new Date()): number {
  return Math.max(1, Math.round((due.getTime() - now.getTime()) / DAY_MS));
}

type Executor = typeof db | Parameters<Parameters<typeof db.transaction>[0]>[0];

/** Calcula o próximo agendamento FSRS da questão e faz o upsert completo em `reviewCards`. */
export async function scheduleQuestionReview(
  executor: Executor,
  questionId: number,
  current: ReviewCardRow | null,
  rating: Grade,
  now = new Date(),
): Promise<ReviewCardFields> {
  const fields = scheduleReview(current, rating, now);
  await executor
    .insert(reviewCards)
    .values({ questionId, ...fields })
    .onConflictDoUpdate({ target: reviewCards.questionId, set: fields });
  return fields;
}
