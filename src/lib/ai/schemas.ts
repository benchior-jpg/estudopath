import { z } from "zod";

// Regra: nada de .positive()/.negative() aqui; o Gemini rejeita exclusiveMinimum.

const base = {
  prompt: z.string().min(1).describe("Enunciado da questão"),
  explanation: z.string().min(1).describe("Explicação didática curta e objetiva da resposta"),
  sourceReference: z
    .string()
    .nullable()
    .describe('Trecho de origem no material, ex.: "Página 4"; null se não houver'),
};

const fourOptions = z.array(z.string().min(1)).min(4).max(4);

export const MultipleChoiceSchema = z.object({
  type: z.literal("multiple_choice"),
  ...base,
  options: fourOptions,
  correctIndex: z.number().int().min(0).max(3),
});

export const TrueFalseSchema = z.object({
  type: z.literal("true_false"),
  ...base,
  correctAnswer: z.boolean(),
});

export const ClozeSchema = z.object({
  type: z.literal("cloze"),
  ...base,
  sentenceWithBlank: z.string().includes("___").describe("Frase contendo ___ no lugar da lacuna"),
  options: fourOptions,
  correctAnswer: z.string().min(1).describe("Deve ser exatamente uma das options"),
}).refine((q) => q.options.includes(q.correctAnswer), {
  message: "correctAnswer precisa ser exatamente uma das options",
  path: ["correctAnswer"],
});

export const OrderStepsSchema = z.object({
  type: z.literal("order_steps"),
  ...base,
  itemsInCorrectOrder: z.array(z.string().min(1)).min(3).max(5),
});

export const MatchPairsSchema = z.object({
  type: z.literal("match_pairs"),
  ...base,
  pairs: z
    .array(z.object({ left: z.string().min(1), right: z.string().min(1) }))
    .min(3)
    .max(4),
});

export const QuestionSchema = z.discriminatedUnion("type", [
  MultipleChoiceSchema,
  TrueFalseSchema,
  ClozeSchema,
  OrderStepsSchema,
  MatchPairsSchema,
]);

export const LessonSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1).describe("Mini-resumo de 2 frases exibido antes da lição"),
  questions: z.array(QuestionSchema).min(5).max(5),
});

export const UnitSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  lessons: z.array(LessonSchema).min(2).max(3),
});

export const GeneratedCourseSchema = z.object({
  title: z.string().min(1),
  description: z.string().min(1),
  units: z.array(UnitSchema).min(2).max(4),
});

export type GeneratedQuestion = z.infer<typeof QuestionSchema>;
export type GeneratedCourse = z.infer<typeof GeneratedCourseSchema>;
