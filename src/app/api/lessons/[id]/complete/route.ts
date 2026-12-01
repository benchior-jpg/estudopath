import { z } from "zod";
import { jsonError, parseId, serverError } from "@/lib/api";
import { updateDailyQuestsProgress } from "@/lib/gamification/quests";
import { creditXp, lessonExists, markLessonCompleted } from "@/lib/db/queries";
import { AttemptsSchema, lessonQuestionIds, recordAttempts } from "@/lib/db/reviews";
import { rateLimit } from "@/lib/security/rate-limit";
import { sessionStats, sessionXp } from "@/lib/xp";

export const runtime = "nodejs";

const BodySchema = z.object({
  attempts: AttemptsSchema.min(1, "Nenhuma resposta enviada."),
});

/**
 * Conclui a lição calculando tudo no servidor a partir das tentativas (o cliente nunca envia XP):
 * precisão, combo, XP (base + combo + lição perfeita), maestria, streak, missões e FSRS.
 */
export async function POST(request: Request, ctx: RouteContext<"/api/lessons/[id]/complete">) {
  const limited = rateLimit(request, "mutation");
  if (limited) return limited;

  const id = parseId((await ctx.params).id);
  if (!id) return jsonError("ID de lição inválido.", 400);

  const parsed = BodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(z.prettifyError(parsed.error), 400);

  try {
    const lesson = await lessonExists(id);
    if (!lesson) return jsonError("Lição não encontrada.", 404);

    const questionIds = await lessonQuestionIds(id);
    const valid = new Set(questionIds);
    const attempts = parsed.data.attempts.filter((a) => valid.has(a.questionId));
    const solved = new Set(attempts.filter((a) => a.isCorrect).map((a) => a.questionId));
    if (questionIds.some((qid) => !solved.has(qid))) {
      return jsonError("A lição ainda não foi concluída: responda todas as questões corretamente.", 422);
    }

    const stats = sessionStats(attempts);
    const perfect = stats.mistakes === 0;
    const xp = sessionXp(lesson.xpReward, stats.maxCombo, perfect);

    const completion = await markLessonCompleted(id, stats.accuracy);
    const { streak, todayXp } = await creditXp(xp.total);
    const reviews = await recordAttempts(attempts, questionIds);
    const quests = await updateDailyQuestsProgress({
      todayXp,
      lessonsCompleted: 1,
      lessonAccuracy: stats.accuracy,
      maxCombo: stats.maxCombo,
      flawlessLesson: perfect,
    });

    return Response.json({
      xp: xp.total,
      xpBreakdown: xp,
      accuracy: stats.accuracy,
      maxCombo: stats.maxCombo,
      perfect,
      streak,
      ...completion,
      reviews,
      quests: quests.quests,
      completedQuests: quests.completedNow,
      bonusXp: quests.bonusXp,
    });
  } catch (e) {
    return serverError("lessons/complete", e);
  }
}
