// Diagnóstico da IA: ping em cada modelo (latência) e 1 geração real validada, gravada e apagada do SQLite.
// Os módulos do app são importados depois de carregar o .env.local, pois leem o env ao carregar.
import { existsSync } from "node:fs";

function describe(error: unknown, errorStatus: (e: unknown) => number | undefined): string {
  const http = errorStatus(error);
  const message = error instanceof Error ? error.message : String(error);
  if (http) {
    const status = message.match(/"status":\s*"([A-Z_]+)"/)?.[1];
    const detail = message.match(/"message":\s*"([^"]{0,140})/)?.[1];
    return `HTTP ${http}${status ? ` ${status}` : ""}${detail ? ` — ${detail}` : ""}`;
  }
  return message.slice(0, 200);
}

async function main() {
  if (existsSync(".env.local")) process.loadEnvFile(".env.local");

  const { getGemini, getModelChain, getAiStatus, errorStatus, AiUnavailableError, MissingApiKeyError, CALL_TIMEOUT_MS } =
    await import("../src/lib/ai/provider");

  let ai;
  try {
    ai = await getGemini();
  } catch (error) {
    if (error instanceof MissingApiKeyError) {
      console.log(`⚠️  ${error.message}`);
      return;
    }
    throw error;
  }

  const status = await getAiStatus();
  const modelChain = await getModelChain();
  console.log(`Chave: ${status.keyType === "vertex" ? "Vertex AI (AQ.)" : "Google AI Studio"}`);
  console.log(`Modelos: ${modelChain.join(", ")}\n`);

  // 1) Ping: uma chamada mínima por modelo, sem retry.
  const working: string[] = [];
  for (const model of modelChain) {
    const start = performance.now();
    try {
      const res = await ai.models.generateContent({
        model,
        contents: "Responda apenas OK",
        config: { abortSignal: AbortSignal.timeout(CALL_TIMEOUT_MS) },
      });
      console.log(`✅ ${model}: "${res.text?.trim()}" em ${Math.round(performance.now() - start)} ms`);
      working.push(model);
    } catch (error) {
      console.log(`❌ ${model}: ${describe(error, errorStatus)} em ${Math.round(performance.now() - start)} ms`);
    }
  }

  if (working.length === 0) {
    console.log("\n⚠️  Nenhum modelo respondeu agora (ex.: 503 momentâneo). O app segue funcionando com a Trilha Demo.");
    return;
  }

  // 2) Geração real começando pelo primeiro modelo que respondeu.
  process.env.GEMINI_MODEL = working[0];
  console.log(`\nGerando trilha "Sistema Solar" com ${working[0]}...`);

  const { generateCourse } = await import("../src/lib/ai/generator");
  const { GeneratedCourseSchema } = await import("../src/lib/ai/schemas");
  const { saveGeneratedCourse } = await import("../src/lib/db/courses");
  const { db } = await import("../src/lib/db");
  const { courses } = await import("../src/lib/db/schema");
  const { eq } = await import("drizzle-orm");

  const start = performance.now();
  try {
    const course = GeneratedCourseSchema.parse(
      await generateCourse({
        mode: "topic",
        topic: "Sistema Solar",
        level: "iniciante",
        goal: "Trilha curta: 2 unidades com 2 lições cada.",
      }),
    );
    const lessons = course.units.flatMap((u) => u.lessons);
    const questions = lessons.flatMap((l) => l.questions);
    console.log(
      `✅ Schema válido em ${Math.round(performance.now() - start)} ms: "${course.title}" — ${course.units.length} unidades, ${lessons.length} lições, ${questions.length} questões.`,
    );

    // Teste de integridade: grava, confere e apaga (as tabelas filhas saem em cascata).
    const courseId = await saveGeneratedCourse(course, { sourceType: "topic", difficulty: "iniciante" });
    const [saved] = await db.select().from(courses).where(eq(courses.id, courseId));
    await db.delete(courses).where(eq(courses.id, courseId));
    console.log(saved ? `✅ Gravação no SQLite conferida (id ${courseId}) e removida.` : "❌ A trilha não foi encontrada no banco.");
  } catch (error) {
    if (error instanceof AiUnavailableError) {
      console.log(`⚠️  ${error.message}`);
    } else {
      console.log(`❌ Falha na geração: ${describe(error, errorStatus)}`);
      process.exitCode = 1;
    }
  }
}

void main();
