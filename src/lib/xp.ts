/** Regras de XP e de estatísticas de sessão. A API calcula tudo no servidor a partir das tentativas. */

/** XP base de uma sessão de revisão (o bônus de combo segue a mesma regra das lições). */
export const REVIEW_BASE_XP = 10;
/** Bônus de lição perfeita (nenhum erro, nenhum coração perdido). */
export const PERFECT_BONUS = 5;
/** XP por acerto no Desafio Relâmpago, com teto por sprint. */
export const SPRINT_XP_PER_HIT = 2;
export const SPRINT_MAX_XP = 40;

/** +2 XP a cada 3 acertos seguidos, até +10. */
export function comboBonus(maxCombo: number): number {
  return Math.min(10, Math.floor(Math.max(0, maxCombo) / 3) * 2);
}

export type XpBreakdown = { base: number; combo: number; perfect: number; total: number };

export function sessionXp(baseXp: number, maxCombo: number, perfect: boolean): XpBreakdown {
  const combo = comboBonus(maxCombo);
  const bonus = perfect ? PERFECT_BONUS : 0;
  return { base: baseXp, combo, perfect: bonus, total: baseXp + combo + bonus };
}

export function sprintXp(score: number): number {
  return Math.min(SPRINT_MAX_XP, Math.max(0, score) * SPRINT_XP_PER_HIT);
}

type AttemptLike = { questionId: number; isCorrect: boolean };

export type SessionStats = {
  answered: number;
  correct: number;
  /** Acertos / respostas, de 0 a 1. */
  accuracy: number;
  maxCombo: number;
  mistakes: number;
};

/** Estatísticas reais a partir da sequência de tentativas (na ordem em que foram respondidas). */
export function sessionStats(attempts: AttemptLike[]): SessionStats {
  let combo = 0;
  let maxCombo = 0;
  let correct = 0;
  for (const a of attempts) {
    if (a.isCorrect) {
      correct++;
      combo++;
      maxCombo = Math.max(maxCombo, combo);
    } else {
      combo = 0;
    }
  }
  const answered = attempts.length;
  return { answered, correct, accuracy: answered ? correct / answered : 0, maxCombo, mistakes: answered - correct };
}
