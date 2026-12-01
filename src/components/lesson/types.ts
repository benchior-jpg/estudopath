import type { GeneratedQuestion } from "@/lib/ai/schemas";

/** Questão pronta para o player: id do banco + embaralhamentos feitos no servidor (evita hydration mismatch). */
export type PlayQuestion = GeneratedQuestion & {
  id: number;
  /** order_steps: índices de itemsInCorrectOrder na ordem exibida. match_pairs: índices dos `right` na coluna direita. */
  shuffle: number[];
};

export type PlayLesson = {
  /** id da lição; 0 numa sessão de revisão. */
  id: number;
  kind: "lesson" | "review";
  title: string;
  xpReward: number;
  /** Destino de "Sair" e "Continuar". */
  exitHref: string;
  questions: PlayQuestion[];
};

/** Texto da resposta correta, mostrado no feedback de erro. */
export function correctAnswerText(q: PlayQuestion): string {
  switch (q.type) {
    case "multiple_choice":
      return q.options[q.correctIndex];
    case "true_false":
      return q.correctAnswer ? "Verdadeiro" : "Falso";
    case "cloze":
      return q.correctAnswer;
    case "order_steps":
      return q.itemsInCorrectOrder.map((s, i) => `${i + 1}. ${s}`).join("  ");
    case "match_pairs":
      return q.pairs.map((p) => `${p.left} → ${p.right}`).join("  ·  ");
  }
}
