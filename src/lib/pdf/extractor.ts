import { extractText, getDocumentProxy } from "unpdf";
import { type CachedPdf, getCachedPdf, saveCachedPdf, sha256 } from "./cache";

/** Limite rígido de upload (também cobre o envio multimodal de PDFs escaneados). */
export const MAX_PDF_BYTES = 10 * 1024 * 1024;
const SCANNED_THRESHOLD = 40;

/** Erro de PDF com o status HTTP adequado (413 grande demais, 400 não é PDF, 422 ilegível). */
export class PdfError extends Error {
  constructor(
    message: string,
    public readonly status: 400 | 413 | 422 = 422,
  ) {
    super(message);
  }
}

export type PdfPage = { pageNumber: number; text: string; charCount: number };

export type PdfExtraction = {
  totalPages: number;
  pages: PdfPage[];
  extractedText: string;
  averageCharsPerPage: number;
  isLikelyScanned: boolean;
  fromCache: boolean;
};

export type PageRange = { startPage?: number; endPage?: number };

const PDF_MAGIC = [0x25, 0x50, 0x44, 0x46, 0x2d]; // "%PDF-"

/** Valida tamanho e assinatura antes de qualquer processamento. */
export function assertValidPdf(bytes: Uint8Array): void {
  if (bytes.byteLength === 0) throw new PdfError("O arquivo PDF está vazio.", 400);
  if (bytes.byteLength > MAX_PDF_BYTES) {
    throw new PdfError("O PDF passa do limite de 10 MB. Envie um arquivo menor.", 413);
  }
  if (!PDF_MAGIC.every((b, i) => bytes[i] === b)) {
    throw new PdfError("O arquivo enviado não é um PDF válido.", 400);
  }
}

const average = (texts: string[]) =>
  texts.length ? Math.round(texts.reduce((sum, t) => sum + t.length, 0) / texts.length) : 0;

/** Texto de todas as páginas: do cache (SHA-256) ou extraído com unpdf e guardado. */
async function readPages(bytes: Uint8Array, fileName: string): Promise<CachedPdf & { fromCache: boolean }> {
  const hash = sha256(bytes);
  const cached = await getCachedPdf(hash);
  if (cached) return { ...cached, fromCache: true };

  let totalPages: number;
  let texts: string[];
  try {
    // pdf.js transfere o buffer recebido; passamos uma cópia para não invalidar o original.
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    ({ totalPages, text: texts } = await extractText(pdf, { mergePages: false }));
  } catch (error) {
    const name = error instanceof Error ? error.name : "";
    if (name === "PasswordException") {
      throw new PdfError("Este PDF é protegido por senha. Remova a proteção e tente de novo.");
    }
    throw new PdfError("Não foi possível ler o PDF. O arquivo pode estar corrompido.");
  }
  if (totalPages === 0) throw new PdfError("O PDF não tem nenhuma página.");

  const pageTexts = Array.from({ length: totalPages }, (_, i) => (texts[i] ?? "").replace(/\s+/g, " ").trim());
  const averageCharsPerPage = average(pageTexts);
  await saveCachedPdf(hash, {
    fileName,
    totalPages,
    pageTexts,
    averageCharsPerPage,
    isLikelyScanned: averageCharsPerPage < SCANNED_THRESHOLD,
  });
  return { totalPages, pageTexts, fromCache: false };
}

export async function extractPdf(
  bytes: Uint8Array,
  { startPage, endPage }: PageRange = {},
  fileName = "documento.pdf",
): Promise<PdfExtraction> {
  assertValidPdf(bytes);
  const { totalPages, pageTexts, fromCache } = await readPages(bytes, fileName);

  const first = Math.max(1, Math.floor(startPage ?? 1));
  const last = Math.min(totalPages, Math.floor(endPage ?? totalPages));
  if (first > last) {
    throw new PdfError(`Intervalo de páginas inválido. O PDF tem ${totalPages} página(s).`);
  }

  const pages: PdfPage[] = [];
  for (let n = first; n <= last; n++) {
    const text = pageTexts[n - 1] ?? "";
    pages.push({ pageNumber: n, text, charCount: text.length });
  }
  const averageCharsPerPage = average(pages.map((p) => p.text));

  return {
    totalPages,
    pages,
    extractedText: pages
      .filter((p) => p.charCount > 0)
      .map((p) => `[Página ${p.pageNumber}]\n${p.text}`)
      .join("\n\n"),
    averageCharsPerPage,
    isLikelyScanned: averageCharsPerPage < SCANNED_THRESHOLD,
    fromCache,
  };
}

/** Corta o texto no último fim de frase que cabe em `limit` caracteres. */
function cutAtSentence(text: string, limit: number): string {
  if (text.length <= limit) return text;
  const slice = text.slice(0, limit);
  const end = Math.max(slice.lastIndexOf(". "), slice.lastIndexOf("! "), slice.lastIndexOf("? "));
  if (end > limit * 0.3) return slice.slice(0, end + 1);
  const space = slice.lastIndexOf(" ");
  return `${slice.slice(0, space > 0 ? space : limit)}…`;
}

/**
 * Reduz o texto para caber em `maxChars`, distribuindo o espaço igualmente entre
 * as páginas (assim o material inteiro é coberto) e mantendo os marcadores [Página X].
 */
export function chunkTextForCourse(text: string, maxChars = 24000): string {
  if (text.length <= maxChars) return text;

  const blocks = text
    .split(/(?=\[Página \d+\])/)
    .map((b) => b.trim())
    .filter(Boolean);
  if (blocks.length <= 1) return cutAtSentence(text, maxChars);

  const budget = Math.floor(maxChars / blocks.length);
  return blocks
    .map((block) => {
      const marker = block.match(/^\[Página \d+\]/)?.[0] ?? "";
      const body = block.slice(marker.length).trim();
      return `${marker}\n${cutAtSentence(body, Math.max(0, budget - marker.length - 3))}`;
    })
    .join("\n\n");
}
