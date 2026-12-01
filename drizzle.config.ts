import { mkdirSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

mkdirSync("./data", { recursive: true });

export default defineConfig({
  dialect: "sqlite",
  schema: "./src/lib/db/schema.ts",
  out: "./drizzle",
  dbCredentials: { url: process.env.DATABASE_URL ?? "file:./data/app.db" },
});
