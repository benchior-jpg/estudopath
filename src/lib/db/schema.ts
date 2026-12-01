import { sql } from "drizzle-orm";
import { index, integer, real, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

export const ACCENT_COLORS = ["emerald", "sky", "violet", "amber"] as const;
export type AccentColor = (typeof ACCENT_COLORS)[number];

export const userStats = sqliteTable("user_stats", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  xpTotal: integer("xp_total").notNull().default(0),
  hearts: integer("hearts").notNull().default(5),
  maxHearts: integer("max_hearts").notNull().default(5),
  currentStreak: integer("current_streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  lastStudyDate: text("last_study_date"),
  dailyGoalXp: integer("daily_goal_xp").notNull().default(50),
  todayXp: integer("today_xp").notNull().default(0),
  /** Dia (YYYY-MM-DD) a que `todayXp` se refere. */
  todayDateKey: text("today_date_key"),
  accentColor: text("accent_color", { enum: ACCENT_COLORS }).notNull().default("emerald"),
  fontScale: text("font_scale", { enum: ["normal", "large"] }).notNull().default("normal"),
  soundEnabled: integer("sound_enabled", { mode: "boolean" }).notNull().default(true),
  sfxVolume: integer("sfx_volume").notNull().default(80),
  musicEnabled: integer("music_enabled", { mode: "boolean" }).notNull().default(true),
  musicVolume: integer("music_volume").notNull().default(35),
  reducedMotion: integer("reduced_motion", { mode: "boolean" }).notNull().default(false),
  bestSprintScore: integer("best_sprint_score").notNull().default(0),
  /** Chave Gemini colada pelo próprio usuário (só local; o .env tem prioridade). */
  customGeminiApiKey: text("custom_gemini_api_key"),
  customGeminiModel: text("custom_gemini_model"),
});

export const courses = sqliteTable("courses", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  title: text("title").notNull(),
  description: text("description"),
  sourceType: text("source_type", { enum: ["topic", "pdf", "demo"] }).notNull(),
  sourceFileName: text("source_file_name"),
  difficulty: text("difficulty", { enum: ["iniciante", "intermediario", "avancado"] })
    .notNull()
    .default("iniciante"),
  colorTheme: text("color_theme").notNull().default("green"),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const units = sqliteTable(
  "units",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    title: text("title").notNull(),
    description: text("description"),
    /** 0 = em progresso, 1 = bronze, 2 = prata, 3 = ouro. */
    masteryLevel: integer("mastery_level").notNull().default(0),
    /** Média da melhor precisão das lições, em % (0–100). */
    bestAccuracy: integer("best_accuracy").notNull().default(0),
  },
  (t) => [index("units_course_id_idx").on(t.courseId)],
);

export const lessons = sqliteTable(
  "lessons",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    unitId: integer("unit_id")
      .notNull()
      .references(() => units.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    title: text("title").notNull(),
    summary: text("summary"),
    xpReward: integer("xp_reward").notNull().default(10),
    completedAt: integer("completed_at", { mode: "timestamp" }),
    bestAccuracy: real("best_accuracy"),
  },
  (t) => [index("lessons_unit_id_idx").on(t.unitId)],
);

export const questions = sqliteTable(
  "questions",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    lessonId: integer("lesson_id")
      .notNull()
      .references(() => lessons.id, { onDelete: "cascade" }),
    orderIndex: integer("order_index").notNull(),
    type: text("type", {
      enum: ["multiple_choice", "cloze", "true_false", "order_steps", "match_pairs"],
    }).notNull(),
    prompt: text("prompt").notNull(),
    payloadJson: text("payload_json").notNull(),
    explanation: text("explanation"),
    sourceReference: text("source_reference"),
  },
  (t) => [index("questions_lesson_id_idx").on(t.lessonId)],
);

export const reviewCards = sqliteTable(
  "review_cards",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    questionId: integer("question_id")
      .notNull()
      .unique()
      .references(() => questions.id, { onDelete: "cascade" }),
    dueAt: integer("due_at", { mode: "timestamp" }).notNull(),
    stability: real("stability").notNull().default(0),
    difficulty: real("difficulty").notNull().default(0),
    elapsedDays: integer("elapsed_days").notNull().default(0),
    scheduledDays: integer("scheduled_days").notNull().default(0),
    reps: integer("reps").notNull().default(0),
    lapses: integer("lapses").notNull().default(0),
    state: integer("state").notNull().default(0),
    lastReviewAt: integer("last_review_at", { mode: "timestamp" }),
  },
  (t) => [index("review_cards_due_at_idx").on(t.dueAt)],
);

/** Texto extraído de PDFs já vistos, pelo SHA-256 do arquivo (evita reprocessar com unpdf). */
export const pdfCache = sqliteTable("pdf_cache", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  sha256: text("sha256").notNull().unique(),
  fileName: text("file_name").notNull(),
  totalPages: integer("total_pages").notNull(),
  averageCharsPerPage: integer("average_chars_per_page").notNull(),
  isLikelyScanned: integer("is_likely_scanned", { mode: "boolean" }).notNull(),
  /** JSON: string[] com o texto normalizado de cada página (índice 0 = página 1). */
  extractedPagesJson: text("extracted_pages_json").notNull(),
  createdAt: integer("created_at", { mode: "timestamp" })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const QUEST_TIERS = ["leve", "foco", "mestre"] as const;
export type QuestTier = (typeof QUEST_TIERS)[number];

export const dailyQuests = sqliteTable(
  "daily_quests",
  {
    id: integer("id").primaryKey({ autoIncrement: true }),
    dateKey: text("date_key").notNull(),
    tier: text("tier", { enum: QUEST_TIERS }).notNull(),
    code: text("code").notNull(),
    title: text("title").notNull(),
    targetValue: integer("target_value").notNull(),
    currentValue: integer("current_value").notNull().default(0),
    xpReward: integer("xp_reward").notNull(),
    completedAt: integer("completed_at", { mode: "timestamp" }),
  },
  (t) => [
    index("daily_quests_date_key_idx").on(t.dateKey),
    uniqueIndex("daily_quests_date_tier_uq").on(t.dateKey, t.tier),
  ],
);
