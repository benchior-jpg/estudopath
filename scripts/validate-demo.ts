import { z } from "zod";
import { demoCourse } from "../src/lib/ai/demo-course";
import { GeneratedCourseSchema } from "../src/lib/ai/schemas";

const result = GeneratedCourseSchema.safeParse(demoCourse);
if (!result.success) {
  console.error("❌ demo-course inválido:\n" + z.prettifyError(result.error));
  process.exit(1);
}

const jsonSchema = JSON.stringify(z.toJSONSchema(GeneratedCourseSchema));
if (jsonSchema.includes("exclusiveMinimum") || jsonSchema.includes("exclusiveMaximum")) {
  console.error("❌ O JSON Schema contém exclusiveMinimum/Maximum (o Gemini rejeita).");
  process.exit(1);
}

const lessons = demoCourse.units.flatMap((u) => u.lessons);
const questions = lessons.flatMap((l) => l.questions);
const types = new Set(questions.map((q) => q.type));
console.log(
  `✅ demo-course válido: ${demoCourse.units.length} unidades, ${lessons.length} lições, ${questions.length} questões, ${types.size} tipos.`,
);
console.log("✅ JSON Schema sem exclusiveMinimum/Maximum.");
