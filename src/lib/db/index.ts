import { mkdirSync } from "node:fs";
import { createClient } from "@libsql/client";
import { drizzle } from "drizzle-orm/libsql";
import * as schema from "./schema";

const url = process.env.DATABASE_URL ?? "file:./data/app.db";

if (url.startsWith("file:")) {
  mkdirSync("./data", { recursive: true });
}

const client = createClient({ url });
// SQLite só aplica ON DELETE CASCADE com foreign_keys ligado em cada conexão.
void client.execute("PRAGMA foreign_keys = ON");

export const db = drizzle(client, { schema });
export { schema };
