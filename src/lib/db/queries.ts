import { asc, count, desc, eq, inArray, lte } from "drizzle-orm";
import type { GeneratedQuestion } from "@/lib/ai/schemas";
import type { PlayLesson, PlayQuestion } from "@/components/lesson/types";
import { db } from "./index";
import { type AccentColor, courses, lessons, questions, reviewCards, units, userStats } from "./schema";

/** Data local (YYYY-MM-DD) usada para streak, meta diária e missões. */
export function localDate(d = new Date()): string {
  return d.toLocaleDateString("sv-SE");
}

function yesterday(): string {
  const d = new Date();
  d.setDate(d.getDate() - 1);
  return localDate(d);
}

export async function ensureStats() {
  const [row] = await db.select().from(userStats).limit(1);
  if (row) return row;
  const [created] = await db.insert(userStats).values({}).returning();
  return created;
}

export type Stats = {
  xpTotal: number;
  hearts: number;
  maxHearts: number;
  streak: number;
  todayXp: number;
  dailyGoalXp: number;
  dueReviews: number;
  bestSprintScore: number;
};

/** Leitura sem efeitos colaterais: streak e XP do dia "vencidos" aparecem zerados. */
export async function getStats(): Promise<Stats> {
  const row = await ensureStats();
  const [{ due }] = await db
    .select({ due: count() })
    .from(reviewCards)
    .where(lte(reviewCards.dueAt, new Date()));
  const today = localDate();
  const streakAlive = row.lastStudyDate === today || row.lastStudyDate === yesterday();
  return {
    xpTotal: row.xpTotal,
    hearts: row.hearts,
    maxHearts: row.maxHearts,
    streak: streakAlive ? row.currentStreak : 0,
    todayXp: row.todayDateKey === today ? row.todayXp : 0,
    dailyGoalXp: row.dailyGoalXp,
    dueReviews: due,
    bestSprintScore: row.bestSprintScore,
  };
}

export type Settings = {
  accentColor: AccentColor;
  fontScale: "normal" | "large";
  dailyGoalXp: number;
  reducedMotion: boolean;
  soundEnabled: boolean;
  sfxVolume: number;
  musicEnabled: boolean;
  musicVolume: number;
  /** Chave Gemini do próprio usuário: só a dica mascarada sai do servidor, nunca o valor. */
  hasCustomApiKey: boolean;
  maskedKeyHint: string | null;
  customGeminiModel: string | null;
  /** GEMINI_API_KEY do ambiente tem prioridade sobre a chave salva. */
  envApiKeyConfigured: boolean;
};

export type SettingsPatch = Partial<
  Pick<
    Settings,
    "accentColor" | "fontScale" | "dailyGoalXp" | "reducedMotion" | "soundEnabled" | "sfxVolume" | "musicEnabled" | "musicVolume"
  > & { customGeminiApiKey: string | null; customGeminiModel: string | null }
>;

function maskKey(key: string): string {
  return `${key.slice(0, 4)}••••${key.slice(-4)}`;
}

function toSettings(row: typeof userStats.$inferSelect): Settings {
  const customKey = row.customGeminiApiKey?.trim() || null;
  return {
    accentColor: row.accentColor,
    fontScale: row.fontScale,
    dailyGoalXp: row.dailyGoalXp,
    reducedMotion: row.reducedMotion,
    soundEnabled: row.soundEnabled,
    sfxVolume: row.sfxVolume,
    musicEnabled: row.musicEnabled,
    musicVolume: row.musicVolume,
    hasCustomApiKey: customKey !== null,
    maskedKeyHint: customKey ? maskKey(customKey) : null,
    customGeminiModel: row.customGeminiModel?.trim() || null,
    envApiKeyConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
  };
}

export async function getSettings(): Promise<Settings> {
  return toSettings(await ensureStats());
}

export async function updateSettings(patch: SettingsPatch): Promise<Settings> {
  const stats = await ensureStats();
  if (Object.keys(patch).length === 0) return toSettings(stats);
  const [row] = await db.update(userStats).set(patch).where(eq(userStats.id, stats.id)).returning();
  return toSettings(row);
}

/** Chave e modelo salvos localmente pelo usuário (uso exclusivo do servidor). */
export async function getCustomAiConfig(): Promise<{ apiKey: string | null; model: string | null }> {
  const row = await ensureStats();
  return { apiKey: row.customGeminiApiKey?.trim() || null, model: row.customGeminiModel?.trim() || null };
}

export type CourseSummary = {
  id: number;
  title: string;
  description: string | null;
  sourceType: "topic" | "pdf" | "demo";
  sourceFileName: string | null;
  totalLessons: number;
  completedLessons: number;
};

export async function listCoursesWithProgress(): Promise<CourseSummary[]> {
  const list = await db.select().from(courses).orderBy(desc(courses.createdAt), desc(courses.id));
  if (list.length === 0) return [];

  const rows = await db
    .select({ courseId: units.courseId, completedAt: lessons.completedAt })
    .from(lessons)
    .innerJoin(units, eq(lessons.unitId, units.id))
    .where(inArray(units.courseId, list.map((c) => c.id)));

  return list.map((c) => {
    const mine = rows.filter((r) => r.courseId === c.id);
    return {
      id: c.id,
      title: c.title,
      description: c.description,
      sourceType: c.sourceType,
      sourceFileName: c.sourceFileName,
      totalLessons: mine.length,
      completedLessons: mine.filter((r) => r.completedAt !== null).length,
    };
  });
}

export type MapLesson = {
  id: number;
  title: string;
  summary: string | null;
  completed: boolean;
  bestAccuracy: number | null;
};

export type MapUnit = {
  id: number;
  title: string;
  description: string | null;
  masteryLevel: number;
  bestAccuracy: number;
  lessons: MapLesson[];
};

export type CourseMap = {
  id: number;
  title: string;
  description: string | null;
  sourceType: "topic" | "pdf" | "demo";
  sourceFileName: string | null;
  units: MapUnit[];
};

export async function getCourseMap(courseId: number): Promise<CourseMap | null> {
  const [course] = await db.select().from(courses).where(eq(courses.id, courseId));
  if (!course) return null;

  const unitRows = await db
    .select()
    .from(units)
    .where(eq(units.courseId, courseId))
    .orderBy(asc(units.orderIndex));
  const lessonRows = unitRows.length
    ? await db
        .select()
        .from(lessons)
        .where(inArray(lessons.unitId, unitRows.map((u) => u.id)))
        .orderBy(asc(lessons.orderIndex))
    : [];

  return {
    id: course.id,
    title: course.title,
    description: course.description,
    sourceType: course.sourceType,
    sourceFileName: course.sourceFileName,
    units: unitRows.map((u) => ({
      id: u.id,
      title: u.title,
      description: u.description,
      masteryLevel: u.masteryLevel,
      bestAccuracy: u.bestAccuracy,
      lessons: lessonRows
        .filter((l) => l.unitId === u.id)
        .map((l) => ({
          id: l.id,
          title: l.title,
          summary: l.summary,
          completed: l.completedAt !== null,
          bestAccuracy: l.bestAccuracy,
        })),
    })),
  };
}

function shuffledIndices(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // Evita entregar a ordem já resolvida.
  if (n > 1 && arr.every((v, i) => v === i)) arr.push(arr.shift()!);
  return arr;
}

/** Linha do banco → questão completa (colunas comuns + payloadJson). */
export function rowToQuestion(q: typeof questions.$inferSelect): GeneratedQuestion {
  return {
    type: q.type,
    prompt: q.prompt,
    explanation: q.explanation ?? "",
    sourceReference: q.sourceReference,
    ...JSON.parse(q.payloadJson),
  } as GeneratedQuestion;
}

function shuffled<T>(items: T[]): T[] {
  return shuffledIndices(items.length).map((i) => items[i]);
}

/** Questão pronta para o player, com embaralhamento (inclusive das alternativas) feito no servidor. */
export function toPlayQuestion(q: typeof questions.$inferSelect): PlayQuestion {
  const question = rowToQuestion(q);
  if (question.type === "multiple_choice") {
    const order = shuffledIndices(question.options.length);
    question.options = order.map((i) => question.options[i]);
    question.correctIndex = order.indexOf(question.correctIndex);
  } else if (question.type === "cloze") {
    question.options = shuffled(question.options);
  }
  const shuffle =
    question.type === "order_steps"
      ? shuffledIndices(question.itemsInCorrectOrder.length)
      : question.type === "match_pairs"
        ? shuffledIndices(question.pairs.length)
        : [];
  return { ...question, id: q.id, shuffle };
}

export async function getLessonForPlay(lessonId: number): Promise<PlayLesson | null> {
  const [row] = await db
    .select({
      id: lessons.id,
      title: lessons.title,
      xpReward: lessons.xpReward,
      courseId: units.courseId,
    })
    .from(lessons)
    .innerJoin(units, eq(lessons.unitId, units.id))
    .where(eq(lessons.id, lessonId));
  if (!row) return null;

  const qs = await db
    .select()
    .from(questions)
    .where(eq(questions.lessonId, lessonId))
    .orderBy(asc(questions.orderIndex));

  return {
    id: row.id,
    kind: "lesson",
    title: row.title,
    xpReward: row.xpReward,
    exitHref: `/trilha/${row.courseId}`,
    questions: shuffled(qs.map(toPlayQuestion)),
  };
}

/**
 * Soma XP (total e do dia) e avança o streak: no máximo +1 por dia calendário,
 * voltando a 1 se passou mais de um dia sem estudar. Devolve streak e XP do dia.
 */
export async function creditXp(xp: number): Promise<{ streak: number; todayXp: number }> {
  const stats = await ensureStats();
  const today = localDate();
  const streak =
    stats.lastStudyDate === today
      ? stats.currentStreak
      : stats.lastStudyDate === yesterday()
        ? stats.currentStreak + 1
        : 1;
  const todayXp = (stats.todayDateKey === today ? stats.todayXp : 0) + xp;

  await db
    .update(userStats)
    .set({
      xpTotal: stats.xpTotal + xp,
      todayXp,
      todayDateKey: today,
      currentStreak: streak,
      longestStreak: Math.max(stats.longestStreak, streak),
      lastStudyDate: today,
    })
    .where(eq(userStats.id, stats.id));

  return { streak, todayXp };
}

/** XP extra (missões): entra no total e no dia, sem mexer no streak. Devolve o XP do dia. */
export async function addBonusXp(xp: number): Promise<number> {
  const stats = await ensureStats();
  const today = localDate();
  const todayXp = (stats.todayDateKey === today ? stats.todayXp : 0) + xp;
  await db
    .update(userStats)
    .set({ xpTotal: stats.xpTotal + xp, todayXp, todayDateKey: today })
    .where(eq(userStats.id, stats.id));
  return todayXp;
}

/** Recalcula a maestria da unidade: 1 = todas concluídas; 2 = média ≥ 80%; 3 = média ≥ 95%. */
export async function recomputeUnitMastery(unitId: number): Promise<{ masteryLevel: number; bestAccuracy: number }> {
  const rows = await db
    .select({ completedAt: lessons.completedAt, bestAccuracy: lessons.bestAccuracy })
    .from(lessons)
    .where(eq(lessons.unitId, unitId));
  const done = rows.filter((r) => r.completedAt !== null);
  const avg = done.length ? done.reduce((sum, r) => sum + (r.bestAccuracy ?? 0), 0) / done.length : 0;
  const allDone = rows.length > 0 && done.length === rows.length;
  const masteryLevel = !allDone ? 0 : avg >= 0.95 ? 3 : avg >= 0.8 ? 2 : 1;
  const bestAccuracy = Math.round(avg * 100);
  await db.update(units).set({ masteryLevel, bestAccuracy }).where(eq(units.id, unitId));
  return { masteryLevel, bestAccuracy };
}

/** Marca a lição como concluída, guarda a melhor precisão e recalcula a maestria da unidade. */
export async function markLessonCompleted(lessonId: number, accuracy: number) {
  const [lesson] = await db.select().from(lessons).where(eq(lessons.id, lessonId));
  if (!lesson) return null;

  await db
    .update(lessons)
    .set({
      completedAt: lesson.completedAt ?? new Date(),
      bestAccuracy: Math.max(lesson.bestAccuracy ?? 0, accuracy),
    })
    .where(eq(lessons.id, lessonId));

  const mastery = await recomputeUnitMastery(lesson.unitId);
  return { firstCompletion: lesson.completedAt === null, ...mastery };
}

export async function lessonExists(lessonId: number) {
  const [row] = await db
    .select({ id: lessons.id, xpReward: lessons.xpReward })
    .from(lessons)
    .where(eq(lessons.id, lessonId));
  return row ?? null;
}

/** Registra a pontuação do sprint; devolve o recorde anterior e se foi batido. */
export async function recordSprintScore(score: number): Promise<{ previousBest: number; newBest: boolean }> {
  const stats = await ensureStats();
  const newBest = score > stats.bestSprintScore;
  if (newBest) await db.update(userStats).set({ bestSprintScore: score }).where(eq(userStats.id, stats.id));
  return { previousBest: stats.bestSprintScore, newBest };
}
