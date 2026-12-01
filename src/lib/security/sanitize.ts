import { z } from "zod";

export const TOPIC_MAX_CHARS = 200;
export const FOCUS_MAX_CHARS = 300;
const FILE_NAME_MAX_CHARS = 120;

// Caracteres de controle (C0, DEL e C1).
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/g;

/** Remove caracteres de controle e espaços repetidos. */
export function cleanText(value: string): string {
  return value.replace(CONTROL_CHARS, " ").replace(/\s+/g, " ").trim();
}

/** Nome de arquivo seguro para exibir/gravar: sem diretórios, `..` nem caracteres de controle. */
export function sanitizeFileName(name: string | null | undefined): string | null {
  if (!name) return null;
  const base = name.split(/[\/]/).pop() ?? "";
  const clean = cleanText(base).replace(/\.{2,}/g, ".").replace(/^\.+/, "").slice(0, FILE_NAME_MAX_CHARS);
  return clean || null;
}

/** Texto livre limpo e com limite de tamanho (para usar nos schemas Zod das rotas). */
export function safeText(max: number) {
  return z.string().transform(cleanText).pipe(z.string().max(max, `Use no máximo ${max} caracteres.`));
}
