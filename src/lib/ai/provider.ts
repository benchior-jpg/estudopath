import { ApiError, GoogleGenAI } from "@google/genai";
import { getCustomAiConfig } from "@/lib/db/queries";

const DEFAULT_MODEL = "gemini-3.8-flash";
const RETRY_DELAYS_MS = [2000, 5000, 10000, 18000];
/** Timeout de segurança por chamada ao modelo. */
export const CALL_TIMEOUT_MS = 45_000;

export class MissingApiKeyError extends Error {
  constructor() {
    super("Nenhuma chave de IA configurada. Cole sua chave gratuita do Gemini em Personalização → Chave de IA, ou use a Trilha Demo.");
  }
}

/** Todos os modelos falharam por indisponibilidade (404) ou sobrecarga (429/503). */
export class AiUnavailableError extends Error {
  constructor(public readonly reason: "overloaded" | "not_found") {
    super(
      reason === "overloaded"
        ? "Modelo de IA temporariamente sobrecarregado. Tente novamente em alguns segundos ou use a Trilha Demo."
        : "Nenhum modelo de IA configurado está disponível para esta chave. Ajuste o modelo em Personalização → Chave de IA (ou GEMINI_MODEL no .env.local) ou use a Trilha Demo.",
    );
  }
}

/** Chaves "AQ." vão para o Vertex AI (modo express); GEMINI_VERTEXAI=true/false sobrescreve. */
export function isVertexAiKey(apiKey: string): boolean {
  const override = process.env.GEMINI_VERTEXAI?.trim().toLowerCase();
  if (override === "true" || override === "false") return override === "true";
  return apiKey.startsWith("AQ.");
}

export type KeyType = "vertex" | "studio" | "none";

type AiConfig = { apiKey: string; models: string[] };

/** Ordem de prioridade: variáveis de ambiente; depois a chave/modelo salvos pelo usuário no banco local. */
async function readAiConfig(): Promise<AiConfig> {
  const envKey = (process.env.GEMINI_API_KEY ?? "").trim();
  const envModel = process.env.GEMINI_MODEL?.trim();
  const custom = envKey && envModel ? { apiKey: null, model: null } : await getCustomAiConfig();
  const primary = envModel || custom.model || DEFAULT_MODEL;
  const fallbacks = (process.env.GEMINI_FALLBACK_MODELS ?? "")
    .split(",")
    .map((m) => m.trim())
    .filter(Boolean);
  return { apiKey: envKey || custom.apiKey || "", models: [...new Set([primary, ...fallbacks])] };
}

export async function hasGeminiKey(): Promise<boolean> {
  return (await readAiConfig()).apiKey.length > 0;
}

/**
 * Estado da configuração da IA, sem expor nenhum caractere da chave.
 * `configured` diz se há chave do Gemini; sem ela o app usa a IA gratuita (engine "free").
 */
export async function getAiStatus(): Promise<{
  configured: boolean;
  engine: "gemini" | "free";
  primaryModel: string;
  keyType: KeyType;
}> {
  const { apiKey, models } = await readAiConfig();
  return {
    configured: apiKey.length > 0,
    engine: apiKey ? "gemini" : "free",
    primaryModel: models[0],
    keyType: !apiKey ? "none" : isVertexAiKey(apiKey) ? "vertex" : "studio",
  };
}

let client: GoogleGenAI | null = null;
let clientKey = "";

function clientFor(apiKey: string): GoogleGenAI {
  if (!apiKey) throw new MissingApiKeyError();
  if (!client || clientKey !== apiKey) {
    client = new GoogleGenAI({
      apiKey,
      vertexai: isVertexAiKey(apiKey),
      // O retry fica a cargo de generateWithRetry; o do SDK multiplicaria as tentativas.
      httpOptions: { retryOptions: { attempts: 1 } },
    });
    clientKey = apiKey;
  }
  return client;
}

/** Cria o cliente só quando a IA é usada, para o servidor subir mesmo sem chave. */
export async function getGemini(): Promise<GoogleGenAI> {
  return clientFor((await readAiConfig()).apiKey);
}

/** Modelo principal seguido dos fallbacks, sem repetições. Lido a cada chamada. */
export async function getModelChain(): Promise<string[]> {
  return (await readAiConfig()).models;
}

/** Lê o status HTTP pelo campo (instanceof falha se houver duas cópias do SDK carregadas). */
export function errorStatus(error: unknown): number | undefined {
  if (error instanceof ApiError) return error.status;
  const status = (error as { status?: unknown } | null)?.status;
  return typeof status === "number" ? status : undefined;
}

function isTimeout(error: unknown): boolean {
  const name = (error as { name?: unknown } | null)?.name;
  return name === "TimeoutError" || name === "AbortError";
}

function isTransient(error: unknown): boolean {
  const status = errorStatus(error);
  if (status === 429 || status === 503) return true;
  const message = error instanceof Error ? error.message : String(error);
  return /UNAVAILABLE|OVERLOADED|RESOURCE_EXHAUSTED/i.test(message);
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Executa `callFn` com backoff exponencial + jitter em erros transitórios (429/503)
 * e troca para o próximo modelo em 404, timeout (45 s) ou quando as tentativas se esgotam.
 * `signal` deve ser repassado em `config.abortSignal` da chamada.
 */
export async function generateWithRetry<T>(
  callFn: (ai: GoogleGenAI, model: string, signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const { apiKey, models } = await readAiConfig();
  const ai = clientFor(apiKey);
  let sawOverload = false;

  for (const model of models) {
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      console.log(`[ai] modelo ${model}: tentativa ${attempt + 1}/${RETRY_DELAYS_MS.length + 1}`);
      try {
        return await callFn(ai, model, AbortSignal.timeout(CALL_TIMEOUT_MS));
      } catch (error) {
        if (errorStatus(error) === 404) {
          console.warn(`[ai] modelo ${model} indisponível (404); indo para o próximo.`);
          break;
        }
        if (isTimeout(error)) {
          // Repetir no mesmo modelo tenderia a estourar o tempo de novo.
          sawOverload = true;
          console.warn(`[ai] modelo ${model} passou de ${CALL_TIMEOUT_MS / 1000} s; indo para o próximo.`);
          break;
        }
        if (!isTransient(error)) throw error;

        sawOverload = true;
        const delay = RETRY_DELAYS_MS[attempt];
        if (delay === undefined) {
          console.warn(`[ai] modelo ${model} continua sobrecarregado; indo para o próximo.`);
          break;
        }
        const wait = Math.round(delay * (0.8 + Math.random() * 0.4));
        console.warn(`[ai] modelo ${model} sobrecarregado (${errorStatus(error) ?? "?"}); nova tentativa em ${wait} ms.`);
        await sleep(wait);
      }
    }
  }

  throw new AiUnavailableError(sawOverload ? "overloaded" : "not_found");
}
