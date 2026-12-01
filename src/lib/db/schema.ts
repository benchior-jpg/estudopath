import { sql } from "drizzle-orm";
import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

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

export const units = sqliteTable("units", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  courseId: integer("course_id")
    .notNull()
    .references(() => courses.id, { onDelete: "cascade" }),
  orderIndex: integer("order_index").notNull(),
  title: text("title").notNull(),
  description: text("description"),
});

export const lessons = sqliteTable("lessons", {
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
});

export const questions = sqliteTable("questions", {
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
});

export const reviewCards = sqliteTable("review_cards", {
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
});
