/**
 * IA gratuita e sem chave (Pollinations, endpoint compatível com OpenAI, nível anônimo).
 * Usada quando não há chave do Gemini, para o app gerar trilhas sem nenhuma configuração.
 */
const FREE_ENDPOINT = process.env.FREE_AI_ENDPOINT?.trim() || "https://text.pollinations.ai/openai";
const FREE_MODEL = process.env.FREE_AI_MODEL?.trim() || "openai";
const FREE_TIMEOUT_MS = 100_000;
/** Falhas de rede/servidor: espera e tenta de novo. */
const RETRY_DELAYS_MS = [3000, 8000];
/** O nível anônimo libera 1 resposta a cada ~45 s por IP (HTTP 402/429 com "Retry after Ns"). */
const MAX_RATE_WAIT_MS = 50_000;

export class FreeAiError extends Error {}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

type ChatResponse = { choices?: { message?: { content?: string | null } }[] };

export async function generateWithFreeAi(system: string, user: string): Promise<string> {
  for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
    console.log(`[ai-free] tentativa ${attempt + 1}/${RETRY_DELAYS_MS.length + 1}`);
    let status = 0;
    let rateWaitMs = 0;
    try {
      const res = await fetch(FREE_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/json" },
        signal: AbortSignal.timeout(FREE_TIMEOUT_MS),
        body: JSON.stringify({
          model: FREE_MODEL,
          messages: [
            { role: "system", content: system },
            { role: "user", content: user },
          ],
          private: true,
        }),
      });
      status = res.status;
      if (res.ok) {
        const body = (await res.json().catch(() => null)) as ChatResponse | null;
        const text = body?.choices?.[0]?.message?.content?.trim();
        if (text) return text;
        throw new FreeAiError("A IA gratuita não retornou conteúdo.");
      }
      if (status === 402 || status === 429) {
        const seconds = Number((await res.text().catch(() => "")).match(/retry after (\d+)\s*s/i)?.[1] ?? 45);
        rateWaitMs = Math.min((seconds + 1) * 1000, MAX_RATE_WAIT_MS);
      }
    } catch (error) {
      if (error instanceof FreeAiError) throw error;
      const name = (error as { name?: unknown } | null)?.name;
      if (name === "TimeoutError" || name === "AbortError") throw new FreeAiError("A IA gratuita demorou demais.");
      // Erro de rede: tenta de novo.
    }
    const retryable = status === 0 || rateWaitMs > 0 || status >= 500;
    const delay = rateWaitMs || RETRY_DELAYS_MS[attempt];
    if (!retryable || attempt === RETRY_DELAYS_MS.length) break;
    console.warn(`[ai-free] falhou (${status || "rede"}); nova tentativa em ${delay} ms.`);
    await sleep(delay);
  }
  throw new FreeAiError("A IA gratuita está indisponível no momento.");
}
