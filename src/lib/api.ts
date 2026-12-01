import { z } from "zod";

/** Resposta de erro padrão das rotas: `{ error }` com status HTTP. */
export function jsonError(message: string, status: number, extra?: Record<string, unknown>) {
  return Response.json({ error: message, ...extra }, { status });
}

/** Loga o erro inesperado no servidor e devolve 500 em JSON (sem stack trace para o cliente). */
export function serverError(tag: string, error: unknown) {
  console.error(`[${tag}]`, error);
  return jsonError("Erro interno no servidor. Tente novamente.", 500);
}

/** Lê e valida o corpo JSON; devolve os dados ou uma resposta 400. */
export async function parseJson<T extends z.ZodType>(
  request: Request,
  schema: T,
): Promise<{ data: z.infer<T>; error?: never } | { data?: never; error: Response }> {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  return parsed.success ? { data: parsed.data } : { error: jsonError(z.prettifyError(parsed.error), 400) };
}

/** Converte o segmento [id] da rota em inteiro positivo (ou null). */
export function parseId(raw: string): number | null {
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : null;
}
