import type { GeneratedCourse, GeneratedQuestion } from "@/lib/ai/schemas";
import { db } from "./index";
import { courses, lessons, questions, units } from "./schema";

type CourseMeta = {
  sourceType: "topic" | "pdf" | "demo";
  sourceFileName?: string | null;
  difficulty: "iniciante" | "intermediario" | "avancado";
};

/** Campos comuns viram colunas; o restante, específico de cada tipo, vai em payloadJson. */
function splitQuestion(q: GeneratedQuestion) {
  const { type, prompt, explanation, sourceReference, ...payload } = q;
  return { type, prompt, explanation, sourceReference, payloadJson: JSON.stringify(payload) };
}

export async function saveGeneratedCourse(course: GeneratedCourse, meta: CourseMeta): Promise<number> {
  return db.transaction(async (tx) => {
    const [{ id: courseId }] = await tx
      .insert(courses)
      .values({
        title: course.title,
        description: course.description,
        sourceType: meta.sourceType,
        sourceFileName: meta.sourceFileName ?? null,
        difficulty: meta.difficulty,
      })
      .returning({ id: courses.id });

    for (const [unitIndex, unit] of course.units.entries()) {
      const [{ id: unitId }] = await tx
        .insert(units)
        .values({ courseId, orderIndex: unitIndex, title: unit.title, description: unit.description })
        .returning({ id: units.id });

      for (const [lessonIndex, lesson] of unit.lessons.entries()) {
        const [{ id: lessonId }] = await tx
          .insert(lessons)
          .values({ unitId, orderIndex: lessonIndex, title: lesson.title, summary: lesson.summary })
          .returning({ id: lessons.id });

        await tx.insert(questions).values(
          lesson.questions.map((q, orderIndex) => ({ lessonId, orderIndex, ...splitQuestion(q) })),
        );
      }
    }

    return courseId;
  });
}
