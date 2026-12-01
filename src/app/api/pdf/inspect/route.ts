import { z } from "zod";
import { jsonError, serverError } from "@/lib/api";
import { extractPdf, MAX_PDF_BYTES, PdfError } from "@/lib/pdf/extractor";
import { rateLimit } from "@/lib/security/rate-limit";
import { sanitizeFileName } from "@/lib/security/sanitize";

export const runtime = "nodejs";

const FieldsSchema = z.object({
  startPage: z.coerce.number().int().min(1).optional(),
  endPage: z.coerce.number().int().min(1).optional(),
});

export async function POST(request: Request) {
  const limited = rateLimit(request, "pdfInspect");
  if (limited) return limited;

  const form = await request.formData().catch(() => null);
  if (!form) return jsonError('Envie o PDF como FormData no campo "file".', 400);

  const file = form.get("file");
  if (!(file instanceof File)) return jsonError('Nenhum arquivo enviado no campo "file".', 400);
  if (file.size > MAX_PDF_BYTES) return jsonError("O PDF passa do limite de 10 MB. Envie um arquivo menor.", 413);

  const fields = FieldsSchema.safeParse({
    startPage: form.get("startPage") || undefined,
    endPage: form.get("endPage") || undefined,
  });
  if (!fields.success) return jsonError(z.prettifyError(fields.error), 400);

  const fileName = sanitizeFileName(file.name) ?? "documento.pdf";
  try {
    const result = await extractPdf(new Uint8Array(await file.arrayBuffer()), fields.data, fileName);
    return Response.json({
      fileName,
      fileSize: file.size,
      totalPages: result.totalPages,
      pages: result.pages.map(({ pageNumber, charCount }) => ({ pageNumber, charCount })),
      totalChars: result.pages.reduce((sum, p) => sum + p.charCount, 0),
      averageCharsPerPage: result.averageCharsPerPage,
      isLikelyScanned: result.isLikelyScanned,
      fromCache: result.fromCache,
    });
  } catch (error) {
    if (error instanceof PdfError) return jsonError(error.message, error.status);
    return serverError("pdf/inspect", error);
  }
}
