import { z } from "zod";
import { jsonError, serverError } from "@/lib/api";
import { saveGeneratedCourse } from "@/lib/db/courses";
import { CourseExportSchema } from "@/lib/db/export";
import { rateLimit } from "@/lib/security/rate-limit";
import { sanitizeFileName } from "@/lib/security/sanitize";

export const runtime = "nodejs";

/** POST /api/courses/import — recebe o .json exportado e cria uma nova trilha (sem progresso). */
export async function POST(request: Request) {
  const limited = rateLimit(request, "mutation");
  if (limited) return limited;

  const parsed = CourseExportSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return jsonError(
      `Arquivo inválido: não é uma trilha exportada pelo EstudoPath.\n${z.prettifyError(parsed.error)}`,
      400,
    );
  }
  try {
    const { course, sourceType, sourceFileName, difficulty } = parsed.data;
    const courseId = await saveGeneratedCourse(course, {
      sourceType,
      sourceFileName: sanitizeFileName(sourceFileName),
      difficulty,
    });
    return Response.json({ courseId });
  } catch (e) {
    return serverError("courses/import", e);
  }
}
