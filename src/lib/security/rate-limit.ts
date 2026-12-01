import { jsonError } from "@/lib/api";

/** Limites por rota (janela deslizante, por IP). */
export const RATE_LIMITS = {
  generate: { limit: 6, windowMs: 10 * 60_000 },
  pdfInspect: { limit: 15, windowMs: 10 * 60_000 },
  mutation: { limit: 60, windowMs: 60_000 },
} as const;

export type RateLimitBucket = keyof typeof RATE_LIMITS;

const MAX_WINDOW_MS = Math.max(...Object.values(RATE_LIMITS).map((r) => r.windowMs));
const CLEANUP_EVERY_MS = 60_000;

/** bucket:ip → instantes (ms) das requisições dentro da janela. */
const hits = new Map<string, number[]>();
let lastCleanup = Date.now();

function cleanup(now: number) {
  if (now - lastCleanup < CLEANUP_EVERY_MS) return;
  lastCleanup = now;
  for (const [key, times] of hits) {
    if (times.length === 0 || now - times[times.length - 1] > MAX_WINDOW_MS) hits.delete(key);
  }
}

export function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "local";
}

/**
 * Registra a requisição e devolve uma resposta 429 (com Retry-After) se o IP passou do limite;
 * caso contrário, `null`.
 */
export function rateLimit(request: Request, bucket: RateLimitBucket): Response | null {
  const { limit, windowMs } = RATE_LIMITS[bucket];
  const now = Date.now();
  cleanup(now);

  const key = `${bucket}:${clientIp(request)}`;
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);

  if (recent.length >= limit) {
    hits.set(key, recent);
    const retryAfter = Math.max(1, Math.ceil((recent[0] + windowMs - now) / 1000));
    const response = jsonError("Muitas requisições em pouco tempo. Aguarde alguns instantes.", 429);
    response.headers.set("Retry-After", String(retryAfter));
    return response;
  }

  recent.push(now);
  hits.set(key, recent);
  return null;
}
