import { asc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { type GeneratedCourse, GeneratedCourseSchema } from "@/lib/ai/schemas";
import { db } from "./index";
import { rowToQuestion } from "./queries";
import { courses, lessons, questions, units } from "./schema";

/** Arquivo .json reimportável na tela inicial. Só conteúdo: progresso e agenda FSRS não viajam. */
export const CourseExportSchema = z.object({
  format: z.literal("estudopath-course"),
  version: z.literal(1),
  sourceType: z.enum(["topic", "pdf", "demo"]),
  sourceFileName: z.string().nullable(),
  difficulty: z.enum(["iniciante", "intermediario", "avancado"]),
  course: GeneratedCourseSchema,
});

export type CourseExport = z.infer<typeof CourseExportSchema>;

export async function getCourseExport(courseId: number): Promise<CourseExport | null> {
  const [course] = await db.select().from(courses).where(eq(courses.id, courseId));
  if (!course) return null;

  const unitRows = await db.select().from(units).where(eq(units.courseId, courseId)).orderBy(asc(units.orderIndex));
  const lessonRows = unitRows.length
    ? await db.select().from(lessons).where(inArray(lessons.unitId, unitRows.map((u) => u.id))).orderBy(asc(lessons.orderIndex))
    : [];
  const questionRows = lessonRows.length
    ? await db
        .select()
        .from(questions)
        .where(inArray(questions.lessonId, lessonRows.map((l) => l.id)))
        .orderBy(asc(questions.orderIndex))
    : [];

  const generated: GeneratedCourse = {
    title: course.title,
    description: course.description ?? "",
    units: unitRows.map((u) => ({
      title: u.title,
      description: u.description ?? "",
      lessons: lessonRows
        .filter((l) => l.unitId === u.id)
        .map((l) => ({
          title: l.title,
          summary: l.summary ?? "",
          questions: questionRows.filter((q) => q.lessonId === l.id).map(rowToQuestion),
        })),
    })),
  };

  return {
    format: "estudopath-course",
    version: 1,
    sourceType: course.sourceType,
    sourceFileName: course.sourceFileName,
    difficulty: course.difficulty,
    course: generated,
  };
}

function answerKey(q: GeneratedCourse["units"][number]["lessons"][number]["questions"][number]): string {
  switch (q.type) {
    case "multiple_choice":
      return q.options.map((o, i) => `${i === q.correctIndex ? "- **(x)**" : "- ( )"} ${o}`).join("\n");
    case "true_false":
      return `**Resposta:** ${q.correctAnswer ? "Verdadeiro" : "Falso"}`;
    case "cloze":
      return `${q.sentenceWithBlank}\n\n**Resposta:** ${q.correctAnswer}`;
    case "order_steps":
      return q.itemsInCorrectOrder.map((s, i) => `${i + 1}. ${s}`).join("\n");
    case "match_pairs":
      return q.pairs.map((p) => `- ${p.left} → **${p.right}**`).join("\n");
  }
}

/** Resumo de estudos (unidades e mini-resumos) seguido do gabarito comentado. */
export function courseToMarkdown({ course, sourceFileName }: CourseExport): string {
  const out: string[] = [`# ${course.title}`, "", course.description, ""];
  if (sourceFileName) out.push(`_Fonte: ${sourceFileName}_`, "");

  out.push("## Resumo de estudos", "");
  for (const [ui, unit] of course.units.entries()) {
    out.push(`### Unidade ${ui + 1}: ${unit.title}`, "", unit.description, "");
    for (const lesson of unit.lessons) out.push(`- **${lesson.title}:** ${lesson.summary}`);
    out.push("");
  }

  out.push("## Gabarito comentado", "");
  let n = 0;
  for (const [ui, unit] of course.units.entries()) {
    out.push(`### Unidade ${ui + 1}: ${unit.title}`, "");
    for (const lesson of unit.lessons) {
      out.push(`#### ${lesson.title}`, "");
      for (const q of lesson.questions) {
        n += 1;
        out.push(`**${n}. ${q.prompt}**`, "", answerKey(q), "", `> ${q.explanation}`);
        if (q.sourceReference) out.push(">", `> _${q.sourceReference}_`);
        out.push("");
      }
    }
  }
  return out.join("\n");
}
