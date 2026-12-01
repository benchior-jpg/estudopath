import { eq } from "drizzle-orm";
import { jsonError, parseId, serverError } from "@/lib/api";
import { db } from "@/lib/db";
import { getCourseMap } from "@/lib/db/queries";
import { courses } from "@/lib/db/schema";
import { rateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

/** GET /api/courses/[id] — trilha com unidades (maestria) e lições (progresso). */
export async function GET(_request: Request, ctx: RouteContext<"/api/courses/[id]">) {
  const id = parseId((await ctx.params).id);
  if (!id) return jsonError("ID de trilha inválido.", 400);
  try {
    const course = await getCourseMap(id);
    if (!course) return jsonError("Trilha não encontrada.", 404);
    return Response.json({ course });
  } catch (e) {
    return serverError("courses/get", e);
  }
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/courses/[id]">) {
  const limited = rateLimit(request, "mutation");
  if (limited) return limited;

  const id = parseId((await ctx.params).id);
  if (!id) return jsonError("ID de trilha inválido.", 400);

  try {
    // Unidades, lições, questões e cards de revisão saem em cascata (FK ON DELETE CASCADE).
    const deleted = await db.delete(courses).where(eq(courses.id, id)).returning({ id: courses.id });
    if (deleted.length === 0) return jsonError("Trilha não encontrada.", 404);
    return Response.json({ deleted: id });
  } catch (e) {
    return serverError("courses/delete", e);
  }
}
