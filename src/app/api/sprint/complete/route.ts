import { z } from "zod";
import { jsonError, serverError } from "@/lib/api";
import { updateDailyQuestsProgress } from "@/lib/gamification/quests";
import { creditXp, recordSprintScore } from "@/lib/db/queries";
import { AttemptsSchema } from "@/lib/db/reviews";
import { sprintQuestionIds, unitHasCompletedLesson } from "@/lib/db/sprint";
import { rateLimit } from "@/lib/security/rate-limit";
import { sessionStats, sprintXp } from "@/lib/xp";

export const runtime = "nodejs";

/** Duração do sprint e teto de respostas plausíveis nesse tempo. */
const SPRINT_SECONDS = 60;
const MAX_ANSWERS = 90;

const BodySchema = z.object({
  unitId: z.number().int().min(1),
  attempts: AttemptsSchema,
});

/** Fecha o Desafio Relâmpago: pontuação, recorde, XP, streak e missões calculados no servidor. */
export async function POST(request: Request) {
  const limited = rateLimit(request, "mutation");
  if (limited) return limited;

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(z.prettifyError(parsed.error), 400);
  const { unitId } = parsed.data;

  try {
    if (!(await unitHasCompletedLesson(unitId))) {
      return jsonError("Conclua ao menos uma lição desta unidade para liberar o Desafio Relâmpago.", 422);
    }
    const valid = new Set(await sprintQuestionIds(unitId));
    const attempts = parsed.data.attempts.filter((a) => valid.has(a.questionId)).slice(0, MAX_ANSWERS);
    const totalMs = attempts.reduce((sum, a) => sum + a.responseTimeMs, 0);
    if (totalMs > (SPRINT_SECONDS + 5) * 1000) {
      return jsonError("As respostas passam do tempo do desafio.", 422);
    }

    const stats = sessionStats(attempts);
    const score = stats.correct;
    const xp = sprintXp(score);
    const record = await recordSprintScore(score);

    // Sem acertos não há estudo a registrar: streak e missões ficam como estão.
    if (xp === 0) return Response.json({ score, xp, maxCombo: stats.maxCombo, ...record, completedQuests: [], bonusXp: 0 });

    const { streak, todayXp } = await creditXp(xp);
    const quests = await updateDailyQuestsProgress({ todayXp, maxCombo: stats.maxCombo });
    return Response.json({
      score,
      xp,
      maxCombo: stats.maxCombo,
      streak,
      ...record,
      completedQuests: quests.completedNow,
      bonusXp: quests.bonusXp,
    });
  } catch (e) {
    return serverError("sprint/complete", e);
  }
}
