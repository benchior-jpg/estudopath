import type { ContentListUnion } from "@google/genai";
import { z } from "zod";
import { chunkTextForCourse } from "@/lib/pdf/extractor";
import { generateWithRetry } from "./provider";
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

function buildContents(input: GenerateInput): ContentListUnion {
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
    case "pdf_scanned":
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
}

/** Remove cercas ```json ... ``` caso o modelo as inclua. */
export function stripCodeFences(text: string): string {
  const match = text.trim().match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : text.trim();
}

async function callModel(contents: ContentListUnion): Promise<string> {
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

export async function generateCourse(input: GenerateInput): Promise<GeneratedCourse> {
  if (input.mode === "pdf_scanned" && input.pdfBytes.byteLength > MAX_SCANNED_PDF_BYTES) {
    throw new GenerationError(
      "Este PDF parece escaneado e passa do limite de 10 MB para leitura visual pela IA. Envie um arquivo menor (ex.: só as páginas que interessam).",
    );
  }

  const first = await callModel(buildContents(input));
  const firstTry = validate(first);
  if (firstTry.ok) return firstTry.course;

  // Uma tentativa de reparo: devolvemos o JSON e os erros do Zod ao modelo.
  const repaired = await callModel(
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
