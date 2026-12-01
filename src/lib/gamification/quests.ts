import { and, asc, eq, isNull } from "drizzle-orm";
import { db } from "@/lib/db";
import { addBonusXp, localDate } from "@/lib/db/queries";
import { dailyQuests, QUEST_TIERS, type QuestTier } from "@/lib/db/schema";

type QuestCode = "earn_xp" | "complete_lessons" | "accuracy_80" | "reviews" | "combo_5" | "flawless";

type QuestDef = { code: QuestCode; title: string; targetValue: number; xpReward: number };

/** Duas opções por nível; a do dia é sorteada de forma determinística pela data. */
const POOL: Record<QuestTier, [QuestDef, QuestDef]> = {
  leve: [
    { code: "earn_xp", title: "Ganhe 30 XP hoje", targetValue: 30, xpReward: 15 },
    { code: "complete_lessons", title: "Conclua 1 lição", targetValue: 1, xpReward: 15 },
  ],
  foco: [
    { code: "accuracy_80", title: "Termine uma lição com 80%+ de precisão", targetValue: 1, xpReward: 30 },
    { code: "reviews", title: "Conclua 8 revisões", targetValue: 8, xpReward: 30 },
  ],
  mestre: [
    { code: "combo_5", title: "Faça um combo de 5 acertos seguidos", targetValue: 1, xpReward: 50 },
    { code: "flawless", title: "Conclua 1 lição sem perder corações", targetValue: 1, xpReward: 50 },
  ],
};

export type DailyQuest = typeof dailyQuests.$inferSelect;

function hash(text: string): number {
  let h = 0;
  for (const ch of text) h = (h * 31 + ch.charCodeAt(0)) | 0;
  return Math.abs(h);
}

/** Missões do dia (cria as 3 na primeira leitura do dia). */
export async function getDailyQuests(dateKey = localDate()): Promise<DailyQuest[]> {
  const existing = await db.select().from(dailyQuests).where(eq(dailyQuests.dateKey, dateKey)).orderBy(asc(dailyQuests.id));
  if (existing.length === QUEST_TIERS.length) return existing;

  await db
    .insert(dailyQuests)
    .values(QUEST_TIERS.map((tier, i) => ({ dateKey, tier, ...POOL[tier][hash(`${dateKey}:${i}`) % 2] })))
    .onConflictDoNothing();
  return db.select().from(dailyQuests).where(eq(dailyQuests.dateKey, dateKey)).orderBy(asc(dailyQuests.id));
}

/** O que aconteceu na sessão concluída (calculado no servidor). */
export type QuestEvent = {
  /** XP do dia já somado com o desta sessão. */
  todayXp: number;
  lessonsCompleted?: number;
  lessonAccuracy?: number;
  reviewsCompleted?: number;
  maxCombo?: number;
  flawlessLesson?: boolean;
};

function nextValue(q: DailyQuest, e: QuestEvent): number {
  switch (q.code as QuestCode) {
    case "earn_xp":
      return Math.max(q.currentValue, e.todayXp);
    case "complete_lessons":
      return q.currentValue + (e.lessonsCompleted ?? 0);
    case "accuracy_80":
      return (e.lessonAccuracy ?? 0) >= 0.8 ? 1 : q.currentValue;
    case "reviews":
      return q.currentValue + (e.reviewsCompleted ?? 0);
    case "combo_5":
      return (e.maxCombo ?? 0) >= 5 ? 1 : q.currentValue;
    case "flawless":
      return e.flawlessLesson ? 1 : q.currentValue;
    default:
      return q.currentValue;
  }
}

/**
 * Atualiza o progresso das missões do dia e credita o XP das que foram concluídas agora.
 * Chamado só pelo backend ao concluir lição, sprint ou revisão.
 */
export async function updateDailyQuestsProgress(event: QuestEvent) {
  const quests = await getDailyQuests();
  const completedNow: DailyQuest[] = [];
  let todayXp = event.todayXp;

  // "Ganhe XP" por último: o bônus das outras missões também conta para ela.
  const ordered = [...quests].sort((a, b) => Number(a.code === "earn_xp") - Number(b.code === "earn_xp"));
  for (const quest of ordered) {
    if (quest.completedAt) continue;
    const value = Math.min(quest.targetValue, nextValue(quest, { ...event, todayXp }));
    if (value === quest.currentValue) continue;

    const done = value >= quest.targetValue;
    const [updated] = await db
      .update(dailyQuests)
      .set({ currentValue: value, completedAt: done ? new Date() : null })
      .where(and(eq(dailyQuests.id, quest.id), isNull(dailyQuests.completedAt)))
      .returning();
    if (updated && done) {
      completedNow.push(updated);
      todayXp = await addBonusXp(updated.xpReward);
    }
  }

  return {
    quests: await getDailyQuests(),
    completedNow,
    bonusXp: completedNow.reduce((sum, q) => sum + q.xpReward, 0),
  };
}
