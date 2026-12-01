import { z } from "zod";
import { jsonError } from "@/lib/api";
import { demoCourse } from "@/lib/ai/demo-course";
import { type GenerateInput, generateCourse, GenerationError } from "@/lib/ai/generator";
import { AiUnavailableError, MissingApiKeyError } from "@/lib/ai/provider";
import { saveGeneratedCourse } from "@/lib/db/courses";
import { extractPdf, MAX_PDF_BYTES, PdfError } from "@/lib/pdf/extractor";
import { rateLimit } from "@/lib/security/rate-limit";
import { FOCUS_MAX_CHARS, safeText, sanitizeFileName, TOPIC_MAX_CHARS } from "@/lib/security/sanitize";

export const runtime = "nodejs";
export const maxDuration = 120;

const LevelSchema = z.enum(["iniciante", "intermediario", "avancado"]).default("iniciante");

const JsonBodySchema = z.discriminatedUnion("mode", [
  z.object({ mode: z.literal("demo") }),
  z.object({
    mode: z.literal("topic"),
    topic: safeText(TOPIC_MAX_CHARS).pipe(z.string().min(2, "Digite um tema com pelo menos 2 caracteres.")),
    level: LevelSchema,
    goal: safeText(FOCUS_MAX_CHARS).optional(),
  }),
]);

const PdfFormSchema = z.object({
  level: LevelSchema,
  startPage: z.coerce.number().int().min(1).optional(),
  endPage: z.coerce.number().int().min(1).optional(),
});

/**
 * JSON  → { mode: "demo" } ou { mode: "topic", topic, level, goal? }
 * FormData → file (PDF), level?, startPage?, endPage?
 */
export async function POST(request: Request) {
  const isForm = request.headers.get("content-type")?.includes("multipart/form-data");
  let isDemo = false;

  try {
    if (!isForm) {
      const parsed = JsonBodySchema.safeParse(await request.json().catch(() => null));
      if (!parsed.success) return jsonError(z.prettifyError(parsed.error), 400);
      const body = parsed.data;
      isDemo = body.mode === "demo";

      // A demo não chama a IA: fica no limite geral de escrita.
      const limited = rateLimit(request, isDemo ? "mutation" : "generate");
      if (limited) return limited;

      if (body.mode === "demo") {
        const courseId = await saveGeneratedCourse(demoCourse, { sourceType: "demo", difficulty: "iniciante" });
        return Response.json({ courseId });
      }

      const course = await generateCourse({
        mode: "topic",
        topic: body.topic,
        level: body.level,
        goal: body.goal || undefined,
      });
      const courseId = await saveGeneratedCourse(course, { sourceType: "topic", difficulty: body.level });
      return Response.json({ courseId });
    }

    const limited = rateLimit(request, "generate");
    if (limited) return limited;

    const form = await request.formData().catch(() => null);
    if (!form) return jsonError('Envie o PDF como FormData no campo "file".', 400);
    const file = form.get("file");
    if (!(file instanceof File)) return jsonError('Nenhum PDF enviado no campo "file".', 400);
    if (file.size > MAX_PDF_BYTES) return jsonError("O PDF passa do limite de 10 MB. Envie um arquivo menor.", 413);

    const fields = PdfFormSchema.safeParse({
      level: form.get("level") || undefined,
      startPage: form.get("startPage") || undefined,
      endPage: form.get("endPage") || undefined,
    });
    if (!fields.success) return jsonError(z.prettifyError(fields.error), 400);
    const { level, startPage, endPage } = fields.data;
    const fileName = sanitizeFileName(file.name) ?? "documento.pdf";

    const bytes = new Uint8Array(await file.arrayBuffer());
    const extraction = await extractPdf(bytes, { startPage, endPage }, fileName);

    // Escaneado: manda o PDF inteiro ao Gemini (o recorte de páginas só vale para texto).
    const input: GenerateInput = extraction.isLikelyScanned
      ? { mode: "pdf_scanned", pdfBytes: bytes, level, fileName }
      : { mode: "pdf_text", text: extraction.extractedText, level, fileName };

    const course = await generateCourse(input);
    const courseId = await saveGeneratedCourse(course, { sourceType: "pdf", sourceFileName: fileName, difficulty: level });
    return Response.json({ courseId });
  } catch (e) {
    if (e instanceof MissingApiKeyError || e instanceof AiUnavailableError) {
      return jsonError(e.message, 503, { canUseDemo: true });
    }
    if (e instanceof PdfError) return jsonError(e.message, e.status);
    if (e instanceof GenerationError) return jsonError(e.message, 422);
    console.error("[courses/generate]", e);
    return isDemo
      ? jsonError("Não foi possível salvar a Trilha Demo. Tente novamente.", 500)
      : jsonError("Falha ao gerar a trilha com a IA. Tente novamente em instantes.", 502);
  }
}
