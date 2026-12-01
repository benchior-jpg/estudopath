import { z } from "zod";
import { jsonError, serverError } from "@/lib/api";
import { updateDailyQuestsProgress } from "@/lib/gamification/quests";
import { creditXp } from "@/lib/db/queries";
import { AttemptsSchema, recordAttempts } from "@/lib/db/reviews";
import { rateLimit } from "@/lib/security/rate-limit";
import { REVIEW_BASE_XP, sessionStats, sessionXp } from "@/lib/xp";

export const runtime = "nodejs";

const BodySchema = z.object({
  attempts: AttemptsSchema.min(1, "Nenhuma resposta enviada."),
});

/** Reagenda as questões revisadas (FSRS) e credita XP, streak e missões, tudo calculado aqui. */
export async function POST(request: Request) {
  const limited = rateLimit(request, "mutation");
  if (limited) return limited;

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(z.prettifyError(parsed.error), 400);

  try {
    const results = await recordAttempts(parsed.data.attempts);
    if (results.length === 0) return jsonError("Questões não encontradas.", 404);

    const reviewed = new Set(results.map((r) => r.questionId));
    const stats = sessionStats(parsed.data.attempts.filter((a) => reviewed.has(a.questionId)));
    const xp = sessionXp(REVIEW_BASE_XP, stats.maxCombo, false);
    const { streak, todayXp } = await creditXp(xp.total);
    const quests = await updateDailyQuestsProgress({
      todayXp,
      reviewsCompleted: results.length,
      maxCombo: stats.maxCombo,
    });

    return Response.json({
      xp: xp.total,
      xpBreakdown: xp,
      accuracy: stats.accuracy,
      maxCombo: stats.maxCombo,
      streak,
      results,
      quests: quests.quests,
      completedQuests: quests.completedNow,
      bonusXp: quests.bonusXp,
    });
  } catch (e) {
    return serverError("reviews/submit", e);
  }
}
