import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { type Client, createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import { bootstrapDatabase } from "./bootstrap";
import * as schema from "./schema";

const url = process.env.DATABASE_URL?.trim() || "file:./data/app.db";
// Turso/libSQL remoto em produção; vazio no SQLite local.
const authToken = process.env.DATABASE_AUTH_TOKEN?.trim() || undefined;

if (url.startsWith("file:")) {
  // Pasta do arquivo: ./data no dev, %APPDATA%\EstudoPath\data no .exe.
  mkdirSync(dirname(url.slice("file:".length)), { recursive: true });
}

const rawClient = createClient({ url, authToken });

let ready: Promise<void> | null = null;

/** Garante tabelas, colunas novas e o registro de `user_stats` (uma vez por processo). */
export function ensureDatabaseReady(): Promise<void> {
  ready ??= bootstrapDatabase(rawClient).catch((error: unknown) => {
    ready = null;
    throw error;
  });
  return ready;
}

const GATED = new Set<PropertyKey>(["execute", "batch", "migrate", "transaction", "executeMultiple"]);

/** Cliente que espera o bootstrap antes de qualquer consulta do Drizzle. */
const client = new Proxy(rawClient, {
  get(target, prop, receiver) {
    const value: unknown = Reflect.get(target, prop, receiver);
    if (!GATED.has(prop) || typeof value !== "function") return value;
    return async (...args: unknown[]) => {
      await ensureDatabaseReady();
      return (value as (...a: unknown[]) => unknown).apply(target, args);
    };
  },
}) as Client;

export const db = drizzle(client, { schema });
export { schema };
