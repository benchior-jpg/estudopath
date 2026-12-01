import { serverError } from "@/lib/api";
import { getDailyQuests } from "@/lib/gamification/quests";
import { localDate } from "@/lib/db/queries";

export const runtime = "nodejs";

/** GET /api/quests — as 3 missões do dia (geradas na primeira leitura). */
export async function GET() {
  try {
    const dateKey = localDate();
    return Response.json({ dateKey, quests: await getDailyQuests(dateKey) });
  } catch (e) {
    return serverError("quests", e);
  }
}
