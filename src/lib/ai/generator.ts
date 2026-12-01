import type { ContentListUnion } from "@google/genai";
import { z } from "zod";
import { chunkTextForCourse } from "@/lib/pdf/extractor";
import { generateWithFreeAi } from "./free-provider";
import { buildCourseFromFacts, buildCourseFromText, fetchTopicText, LocalGenerationError, parseFactSheet } from "./local-generator";
import { generateWithRetry, hasGeminiKey } from "./provider";
import { type GeneratedCourse, GeneratedCourseSchema } from "./schemas";

export const MAX_SCANNED_PDF_BYTES = 10 * 1024 * 1024;

export type Difficulty = "iniciante" | "intermediario" | "avancado";

export type GenerateInput =
  | { mode: "topic"; topic: string; level: Difficulty; goal?: string }
  | { mode: "pdf_text"; text: string; level: Difficulty; fileName?: string }
  | { mode: "pdf_scanned"; pdfBytes: Uint8Array; level: Difficulty; fileName?: string };

export class GenerationError extends Error {}

// Limites de tamanho e regex multiplicam os estados do decodificador do Gemini (erro 400
// "too many states"). Enviamos só a estrutura; o Zod valida tudo depois, com reparo.
const STRIPPED_KEYS = new Set(["$schema", "minItems", "maxItems", "minLength", "maxLength", "pattern"]);

function stripConstraints(node: unknown): unknown {
  if (Array.isArray(node)) return node.map(stripConstraints);
  if (node && typeof node === "object") {
    return Object.fromEntries(
      Object.entries(node)
        .filter(([key]) => !STRIPPED_KEYS.has(key))
        .map(([key, value]) => [key, stripConstraints(value)]),
    );
  }
  return node;
}

const responseJsonSchema = stripConstraints(z.toJSONSchema(GeneratedCourseSchema));

const SYSTEM_INSTRUCTION = `Você é um designer instrucional que cria trilhas de estudo gamificadas em português do Brasil, no estilo Duolingo.
Regras:
- Crie de 2 a 4 unidades (mais unidades para materiais maiores), cada uma com 2 ou 3 lições progressivas.
- Cada lição tem um "summary" de exatamente 2 frases e exatamente 5 questões, misturando os 5 tipos: multiple_choice, true_false, cloze, order_steps e match_pairs.
- multiple_choice: 4 opções e correctIndex de 0 a 3. cloze: sentenceWithBlank contém "___" e correctAnswer é idêntico a uma das 4 options.
- order_steps: 3 a 5 itens na ordem correta. match_pairs: 3 ou 4 pares.
- "explanation" é curta, didática e objetiva.
- "sourceReference" aponta a página do material (ex.: "Página 4") quando houver; caso contrário, null.
- Use somente conteúdo correto. Quando houver material, baseie-se nele e não invente fatos que não estão no texto.
- Responda apenas com o JSON pedido.`;

const LEVEL_LABEL: Record<Difficulty, string> = {
  iniciante: "iniciante",
  intermediario: "intermediário",
  avancado: "avançado",
};

type TextInput = Exclude<GenerateInput, { mode: "pdf_scanned" }>;

function buildTextPrompt(input: TextInput): string {
  const level = `Nível do aluno: ${LEVEL_LABEL[input.level]}.`;
  switch (input.mode) {
    case "topic":
      return [
        `Crie uma trilha sobre o tema: "${input.topic}".`,
        level,
        input.goal ? `Objetivo do aluno: ${input.goal}` : "",
        "Use sourceReference = null em todas as questões.",
      ]
        .filter(Boolean)
        .join("\n");
    case "pdf_text":
      return [
        `Crie uma trilha a partir do material abaixo${input.fileName ? ` (arquivo "${input.fileName}")` : ""}.`,
        level,
        "Os marcadores [Página X] indicam a página de origem; use-os em sourceReference.",
        "<material>",
        chunkTextForCourse(input.text),
        "</material>",
      ].join("\n");
  }
}

function buildContents(input: GenerateInput): ContentListUnion {
  if (input.mode !== "pdf_scanned") return buildTextPrompt(input);
  const level = `Nível do aluno: ${LEVEL_LABEL[input.level]}.`;
  return [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: "application/pdf",
                data: Buffer.from(input.pdfBytes).toString("base64"),
              },
            },
            {
              text: `Crie uma trilha a partir deste PDF${input.fileName ? ` ("${input.fileName}")` : ""}. ${level} Use o número da página em sourceReference.`,
            },
          ],
        },
      ];
}

/** Remove cercas ```json ... ``` caso o modelo as inclua. */
export function stripCodeFences(text: string): string {
  const match = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : text.trim();
}

async function callGemini(contents: ContentListUnion): Promise<string> {
  const response = await generateWithRetry((ai, model, abortSignal) =>
    ai.models.generateContent({
      model,
      contents,
      config: {
        abortSignal,
        systemInstruction: SYSTEM_INSTRUCTION,
        responseMimeType: "application/json",
        responseJsonSchema,
      },
    }),
  );
  const text = response.text;
  if (!text) throw new GenerationError("A IA não retornou conteúdo. Tente novamente.");
  return stripCodeFences(text);
}

function validate(raw: string) {
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false as const, errors: "A resposta não é um JSON válido." };
  }
  const result = GeneratedCourseSchema.safeParse(json);
  return result.success
    ? { ok: true as const, course: result.data }
    : { ok: false as const, errors: z.prettifyError(result.error) };
}

/** Gera com um modelo e faz uma tentativa de reparo devolvendo os erros do Zod. */
async function generateValidated(call: (contents: ContentListUnion) => Promise<string>, contents: ContentListUnion) {
  const first = await call(contents);
  const firstTry = validate(first);
  if (firstTry.ok) return firstTry.course;
  console.warn("[ai] resposta fora do formato; pedindo correção.", firstTry.errors.slice(0, 500));

  const repaired = await call(
    [
      "O JSON abaixo não passou na validação. Corrija apenas o necessário e devolva a trilha completa.",
      "Erros:",
      firstTry.errors,
      "JSON:",
      first,
    ].join("\n"),
  );
  const secondTry = validate(repaired);
  if (secondTry.ok) return secondTry.course;

  throw new GenerationError(
    `A IA gerou uma trilha fora do formato esperado, mesmo após uma correção. Tente novamente.\n${secondTry.errors}`,
  );
}

// A saída do nível gratuito é cortada em ~6 mil caracteres: pedimos só um resumo de fatos
// compacto e o montador local transforma cada fato nos 5 tipos de questão.
const FREE_FACTS_INSTRUCTION = `Você é um professor que prepara resumos de estudo em português do Brasil.
Escreva SOMENTE linhas neste formato, sem markdown e sem comentários:
TITULO: <título curto da trilha>
DESCRICAO: <uma frase sobre a trilha>
UNIDADE: <título da unidade>
<termo-chave> | <frase curta e correta (até 140 caracteres) que contém o termo-chave exatamente como escrito>
Regras:
- 3 unidades em ordem didática, cada uma com 8 fatos.
- O termo-chave tem 1 a 3 palavras e aparece literalmente na frase; use termos diferentes em cada fato.
- Só fatos verdadeiros. Quando houver material, use apenas o que está nele.`;

/** IA gratuita → resumo de fatos → trilha montada localmente. */
async function generateWithFreeFacts(input: TextInput): Promise<GeneratedCourse> {
  const level = `Nível do aluno: ${LEVEL_LABEL[input.level]}.`;
  const prompt =
    input.mode === "topic"
      ? [`Tema: "${input.topic}".`, level, input.goal ? `Objetivo do aluno: ${input.goal}` : ""].filter(Boolean).join("\n")
      : [`Resuma o material abaixo em fatos.`, level, "<material>", chunkTextForCourse(input.text, 12000), "</material>"].join("\n");
  const fallbackTitle = input.mode === "topic" ? input.topic : input.fileName?.replace(/\.pdf$/i, "") || "Meu PDF";
  const sheet = parseFactSheet(await generateWithFreeAi(FREE_FACTS_INSTRUCTION, prompt), fallbackTitle);
  return buildCourseFromFacts(sheet);
}

/** Último recurso: trilha montada localmente a partir de texto real (Wikipédia ou PDF). */
async function generateLocally(input: TextInput): Promise<GeneratedCourse> {
  try {
    if (input.mode === "topic") {
      const { title, text } = await fetchTopicText(input.topic);
      return buildCourseFromText({
        title,
        text,
        description: `Trilha sobre ${title} montada a partir da Wikipédia em português.`,
      });
    }
    const title = input.fileName?.replace(/\.pdf$/i, "") || "Meu PDF";
    return buildCourseFromText({ title, text: input.text, description: `Trilha montada a partir do PDF "${title}".` });
  } catch (error) {
    if (error instanceof LocalGenerationError) throw new GenerationError(error.message);
    throw error;
  }
}

/**
 * Cadeia de geração, sem exigir nada do usuário:
 * 1. Gemini, se houver chave (melhor qualidade; único que lê PDF escaneado);
 * 2. IA gratuita sem chave;
 * 3. gerador local a partir do texto real (Wikipédia para temas, texto do PDF).
 */
export async function generateCourse(input: GenerateInput): Promise<GeneratedCourse> {
  if (input.mode === "pdf_scanned" && input.pdfBytes.byteLength > MAX_SCANNED_PDF_BYTES) {
    throw new GenerationError(
      "Este PDF parece escaneado e passa do limite de 10 MB para leitura visual pela IA. Envie um arquivo menor (ex.: só as páginas que interessam).",
    );
  }

  if (input.mode === "pdf_scanned") {
    if (!(await hasGeminiKey())) {
      throw new GenerationError(
        "Este PDF é escaneado (imagem, sem texto selecionável). Para lê-lo é preciso uma chave gratuita do Gemini em Personalização → Chave de IA. PDFs com texto e temas livres funcionam sem chave.",
      );
    }
    return generateValidated(callGemini, buildContents(input));
  }

  if (await hasGeminiKey()) {
    try {
      return await generateValidated(callGemini, buildTextPrompt(input));
    } catch (error) {
      console.warn("[ai] Gemini falhou; usando a IA gratuita.", error instanceof Error ? error.message : error);
    }
  }

  try {
    return await generateWithFreeFacts(input);
  } catch (error) {
    console.warn("[ai] IA gratuita falhou; usando o gerador local.", error instanceof Error ? error.message : error);
  }
  return generateLocally(input);
}
