import { jsonError, parseId, serverError } from "@/lib/api";
import { listDueReviews } from "@/lib/db/reviews";

export const runtime = "nodejs";

/** Segundos médios por questão de revisão (base da estimativa de tempo). */
const SECONDS_PER_REVIEW = 20;

/** GET /api/reviews/due?courseId=ID&limit=N — total vencido, tempo estimado e até N questões priorizadas. */
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const rawCourse = params.get("courseId") ?? params.get("trilha");
  const courseId = rawCourse ? parseId(rawCourse) : undefined;
  if (courseId === null) return jsonError("ID de trilha inválido.", 400);
  const limit = Math.min(50, Math.max(1, Number(params.get("limit")) || 15));
  try {
    const { count, items } = await listDueReviews({ courseId, limit });
    const estimatedMinutes = count === 0 ? 0 : Math.max(1, Math.ceil((count * SECONDS_PER_REVIEW) / 60));
    return Response.json({ count, estimatedMinutes, items });
  } catch (e) {
    return serverError("reviews/due", e);
  }
}
