import { mkdirSync } from "node:fs";
import { defineConfig } from "drizzle-kit";

const url = process.env.DATABASE_URL?.trim() || "file:./data/app.db";
const authToken = process.env.DATABASE_AUTH_TOKEN?.trim();

if (url.startsWith("file:")) mkdirSync("./data", { recursive: true });

export default authToken
  ? defineConfig({ dialect: "turso", schema: "./src/lib/db/schema.ts", out: "./drizzle", dbCredentials: { url, authToken } })
  : defineConfig({ dialect: "sqlite", schema: "./src/lib/db/schema.ts", out: "./drizzle", dbCredentials: { url } });
