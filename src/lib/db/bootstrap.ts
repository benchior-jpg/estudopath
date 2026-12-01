import type { Client } from "@libsql/client";

/**
 * Cria o schema do zero (idempotente) para o banco funcionar sem `drizzle-kit`
 * — ex.: no .exe recém-aberto num computador zerado. Espelha `schema.ts`;
 * ao adicionar coluna lá, inclua-a aqui e em ADDED_COLUMNS.
 */
const CREATE_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS courses (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    title text NOT NULL,
    description text,
    source_type text NOT NULL,
    source_file_name text,
    difficulty text DEFAULT 'iniciante' NOT NULL,
    color_theme text DEFAULT 'green' NOT NULL,
    created_at integer DEFAULT (unixepoch()) NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS units (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    course_id integer NOT NULL,
    order_index integer NOT NULL,
    title text NOT NULL,
    description text,
    mastery_level integer DEFAULT 0 NOT NULL,
    best_accuracy integer DEFAULT 0 NOT NULL,
    FOREIGN KEY (course_id) REFERENCES courses(id) ON UPDATE no action ON DELETE cascade
  )`,
  "CREATE INDEX IF NOT EXISTS units_course_id_idx ON units (course_id)",
  `CREATE TABLE IF NOT EXISTS lessons (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    unit_id integer NOT NULL,
    order_index integer NOT NULL,
    title text NOT NULL,
    summary text,
    xp_reward integer DEFAULT 10 NOT NULL,
    completed_at integer,
    best_accuracy real,
    FOREIGN KEY (unit_id) REFERENCES units(id) ON UPDATE no action ON DELETE cascade
  )`,
  "CREATE INDEX IF NOT EXISTS lessons_unit_id_idx ON lessons (unit_id)",
  `CREATE TABLE IF NOT EXISTS questions (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    lesson_id integer NOT NULL,
    order_index integer NOT NULL,
    type text NOT NULL,
    prompt text NOT NULL,
    payload_json text NOT NULL,
    explanation text,
    source_reference text,
    FOREIGN KEY (lesson_id) REFERENCES lessons(id) ON UPDATE no action ON DELETE cascade
  )`,
  "CREATE INDEX IF NOT EXISTS questions_lesson_id_idx ON questions (lesson_id)",
  `CREATE TABLE IF NOT EXISTS review_cards (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    question_id integer NOT NULL,
    due_at integer NOT NULL,
    stability real DEFAULT 0 NOT NULL,
    difficulty real DEFAULT 0 NOT NULL,
    elapsed_days integer DEFAULT 0 NOT NULL,
    scheduled_days integer DEFAULT 0 NOT NULL,
    reps integer DEFAULT 0 NOT NULL,
    lapses integer DEFAULT 0 NOT NULL,
    state integer DEFAULT 0 NOT NULL,
    last_review_at integer,
    FOREIGN KEY (question_id) REFERENCES questions(id) ON UPDATE no action ON DELETE cascade
  )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS review_cards_question_id_unique ON review_cards (question_id)",
  "CREATE INDEX IF NOT EXISTS review_cards_due_at_idx ON review_cards (due_at)",
  `CREATE TABLE IF NOT EXISTS pdf_cache (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    sha256 text NOT NULL,
    file_name text NOT NULL,
    total_pages integer NOT NULL,
    average_chars_per_page integer NOT NULL,
    is_likely_scanned integer NOT NULL,
    extracted_pages_json text NOT NULL,
    created_at integer DEFAULT (unixepoch()) NOT NULL
  )`,
  "CREATE UNIQUE INDEX IF NOT EXISTS pdf_cache_sha256_unique ON pdf_cache (sha256)",
  `CREATE TABLE IF NOT EXISTS daily_quests (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    date_key text NOT NULL,
    tier text NOT NULL,
    code text NOT NULL,
    title text NOT NULL,
    target_value integer NOT NULL,
    current_value integer DEFAULT 0 NOT NULL,
    xp_reward integer NOT NULL,
    completed_at integer
  )`,
  "CREATE INDEX IF NOT EXISTS daily_quests_date_key_idx ON daily_quests (date_key)",
  "CREATE UNIQUE INDEX IF NOT EXISTS daily_quests_date_tier_uq ON daily_quests (date_key, tier)",
  `CREATE TABLE IF NOT EXISTS user_stats (
    id integer PRIMARY KEY AUTOINCREMENT NOT NULL,
    xp_total integer DEFAULT 0 NOT NULL,
    hearts integer DEFAULT 5 NOT NULL,
    max_hearts integer DEFAULT 5 NOT NULL,
    current_streak integer DEFAULT 0 NOT NULL,
    longest_streak integer DEFAULT 0 NOT NULL,
    last_study_date text,
    daily_goal_xp integer DEFAULT 50 NOT NULL,
    today_xp integer DEFAULT 0 NOT NULL,
    today_date_key text,
    accent_color text DEFAULT 'emerald' NOT NULL,
    font_scale text DEFAULT 'normal' NOT NULL,
    sound_enabled integer DEFAULT true NOT NULL,
    sfx_volume integer DEFAULT 80 NOT NULL,
    music_enabled integer DEFAULT true NOT NULL,
    music_volume integer DEFAULT 35 NOT NULL,
    reduced_motion integer DEFAULT false NOT NULL,
    best_sprint_score integer DEFAULT 0 NOT NULL,
    custom_gemini_api_key text,
    custom_gemini_model text
  )`,
];

/** Colunas que bancos antigos podem não ter: [tabela, coluna, definição]. */
const ADDED_COLUMNS: [string, string, string][] = [
  ["user_stats", "custom_gemini_api_key", "text"],
  ["user_stats", "custom_gemini_model", "text"],
];

export async function bootstrapDatabase(client: Client): Promise<void> {
  // SQLite só aplica ON DELETE CASCADE com foreign_keys ligado.
  await client.execute("PRAGMA foreign_keys = ON");
  await client.batch(CREATE_STATEMENTS, "write");

  for (const [table, column, definition] of ADDED_COLUMNS) {
    const info = await client.execute(`PRAGMA table_info(${table})`);
    if (!info.rows.some((r) => r.name === column)) {
      await client.execute(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }

  await client.execute("INSERT INTO user_stats (id) SELECT 1 WHERE NOT EXISTS (SELECT 1 FROM user_stats)");
}
