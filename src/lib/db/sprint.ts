import { and, asc, eq, inArray, isNotNull } from "drizzle-orm";
import type { PlayQuestion } from "@/components/lesson/types";
import { db } from "./index";
import { toPlayQuestion } from "./queries";
import { lessons, questions, units } from "./schema";

/** Tipos respondidos com um toque: entram no Desafio Relâmpago. */
export const SPRINT_TYPES = ["multiple_choice", "true_false", "cloze"] as const;

export type SprintData = {
  unitId: number;
  unitTitle: string;
  courseId: number;
  questions: PlayQuestion[];
};

/** Unidade apta ao sprint: tem ao menos 1 lição concluída. */
export async function unitHasCompletedLesson(unitId: number): Promise<boolean> {
  const [row] = await db
    .select({ id: lessons.id })
    .from(lessons)
    .where(and(eq(lessons.unitId, unitId), isNotNull(lessons.completedAt)))
    .limit(1);
  return Boolean(row);
}

export async function getSprintData(courseId: number, unitId: number): Promise<SprintData | null> {
  const [unit] = await db
    .select({ id: units.id, title: units.title, courseId: units.courseId })
    .from(units)
    .where(and(eq(units.id, unitId), eq(units.courseId, courseId)));
  if (!unit || !(await unitHasCompletedLesson(unitId))) return null;

  const rows = await db
    .select({ question: questions })
    .from(questions)
    .innerJoin(lessons, eq(questions.lessonId, lessons.id))
    .where(and(eq(lessons.unitId, unitId), inArray(questions.type, [...SPRINT_TYPES])))
    .orderBy(asc(lessons.orderIndex), asc(questions.orderIndex));

  return { unitId: unit.id, unitTitle: unit.title, courseId: unit.courseId, questions: rows.map((r) => toPlayQuestion(r.question)) };
}

export async function sprintQuestionIds(unitId: number): Promise<number[]> {
  const rows = await db
    .select({ id: questions.id })
    .from(questions)
    .innerJoin(lessons, eq(questions.lessonId, lessons.id))
    .where(and(eq(lessons.unitId, unitId), inArray(questions.type, [...SPRINT_TYPES])));
  return rows.map((r) => r.id);
}
