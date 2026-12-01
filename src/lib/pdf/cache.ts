import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db } from "@/lib/db";
import { pdfCache } from "@/lib/db/schema";

export type CachedPdf = {
  totalPages: number;
  /** Texto normalizado de cada página (índice 0 = página 1). */
  pageTexts: string[];
};

export function sha256(bytes: Uint8Array): string {
  return createHash("sha256").update(bytes).digest("hex");
}

export async function getCachedPdf(hash: string): Promise<CachedPdf | null> {
  const [row] = await db
    .select({ totalPages: pdfCache.totalPages, extractedPagesJson: pdfCache.extractedPagesJson })
    .from(pdfCache)
    .where(eq(pdfCache.sha256, hash));
  if (!row) return null;
  try {
    const pageTexts: unknown = JSON.parse(row.extractedPagesJson);
    if (!Array.isArray(pageTexts) || !pageTexts.every((t) => typeof t === "string")) return null;
    return { totalPages: row.totalPages, pageTexts };
  } catch {
    return null;
  }
}

export async function saveCachedPdf(
  hash: string,
  entry: CachedPdf & { fileName: string; averageCharsPerPage: number; isLikelyScanned: boolean },
): Promise<void> {
  await db
    .insert(pdfCache)
    .values({
      sha256: hash,
      fileName: entry.fileName,
      totalPages: entry.totalPages,
      averageCharsPerPage: entry.averageCharsPerPage,
      isLikelyScanned: entry.isLikelyScanned,
      extractedPagesJson: JSON.stringify(entry.pageTexts),
    })
    .onConflictDoNothing({ target: pdfCache.sha256 });
}
