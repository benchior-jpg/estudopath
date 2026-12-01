import { and, asc, count, desc, eq, inArray, lte } from "drizzle-orm";
import { z } from "zod";
import type { PlayQuestion } from "@/components/lesson/types";
import { computeAutoRating, daysUntil, scheduleQuestionReview } from "@/lib/srs/fsrs";
import { db } from "./index";
import { toPlayQuestion } from "./queries";
import { courses, lessons, questions, reviewCards, units } from "./schema";

export const AttemptsSchema = z
  .array(
    z.object({
      questionId: z.number().int().min(1),
      isCorrect: z.boolean(),
      responseTimeMs: z.number().int().min(0).max(3_600_000),
    }),
  )
  .max(500);

export type AttemptInput = z.infer<typeof AttemptsSchema>[number];

export type ReviewResult = { questionId: number; prompt: string; dueAt: string; nextReviewDays: number };

/**
 * Reagenda (FSRS) cada questão praticada. Só a primeira tentativa de cada questão conta:
 * a repetição de um erro na mesma sessão não é uma lembrança independente.
 * `onlyQuestionIds` restringe às questões válidas para a sessão (ex.: as da lição).
 */
export async function recordAttempts(attempts: AttemptInput[], onlyQuestionIds?: number[]): Promise<ReviewResult[]> {
  const first = new Map<number, AttemptInput>();
  for (const a of attempts) if (!first.has(a.questionId)) first.set(a.questionId, a);
  const allowed = onlyQuestionIds ? new Set(onlyQuestionIds) : null;
  const ids = [...first.keys()].filter((id) => !allowed || allowed.has(id));
  if (ids.length === 0) return [];

  const qs = await db.select({ id: questions.id, prompt: questions.prompt }).from(questions).where(inArray(questions.id, ids));
  const existing = await db.select().from(reviewCards).where(inArray(reviewCards.questionId, ids));
  const now = new Date();

  const results: ReviewResult[] = [];
  await db.transaction(async (tx) => {
    for (const q of qs) {
      const a = first.get(q.id)!;
      const fields = await scheduleQuestionReview(
        tx,
        q.id,
        existing.find((c) => c.questionId === q.id) ?? null,
        computeAutoRating(a.isCorrect, a.responseTimeMs),
        now,
      );
      results.push({ questionId: q.id, prompt: q.prompt, dueAt: fields.dueAt.toISOString(), nextReviewDays: daysUntil(fields.dueAt, now) });
    }
  });
  return results;
}

export async function lessonQuestionIds(lessonId: number): Promise<number[]> {
  const rows = await db.select({ id: questions.id }).from(questions).where(eq(questions.lessonId, lessonId));
  return rows.map((r) => r.id);
}

export type DueItem = {
  question: PlayQuestion;
  courseId: number;
  courseTitle: string;
  dueAt: string;
  lapses: number;
};

/** Questões vencidas, das mais atrasadas/esquecidas para as demais. */
export async function listDueReviews(opts: { courseId?: number; limit?: number } = {}) {
  const now = new Date();
  const where = and(
    lte(reviewCards.dueAt, now),
    opts.courseId !== undefined ? eq(units.courseId, opts.courseId) : undefined,
  );

  const [{ total }] = await db
    .select({ total: count() })
    .from(reviewCards)
    .innerJoin(questions, eq(reviewCards.questionId, questions.id))
    .innerJoin(lessons, eq(questions.lessonId, lessons.id))
    .innerJoin(units, eq(lessons.unitId, units.id))
    .where(where);

  const rows = await db
    .select({
      question: questions,
      courseId: courses.id,
      courseTitle: courses.title,
      dueAt: reviewCards.dueAt,
      lapses: reviewCards.lapses,
    })
    .from(reviewCards)
    .innerJoin(questions, eq(reviewCards.questionId, questions.id))
    .innerJoin(lessons, eq(questions.lessonId, lessons.id))
    .innerJoin(units, eq(lessons.unitId, units.id))
    .innerJoin(courses, eq(units.courseId, courses.id))
    .where(where)
    // Mais lapsos primeiro (conceitos que costumam ser esquecidos); depois, as mais atrasadas.
    .orderBy(desc(reviewCards.lapses), asc(reviewCards.dueAt))
    .limit(opts.limit ?? 15);

  const items: DueItem[] = rows.map((r) => ({
    question: toPlayQuestion(r.question),
    courseId: r.courseId,
    courseTitle: r.courseTitle,
    dueAt: r.dueAt.toISOString(),
    lapses: r.lapses,
  }));
  return { count: total, items };
}
