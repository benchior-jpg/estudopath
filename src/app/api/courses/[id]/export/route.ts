import { jsonError, serverError } from "@/lib/api";
import { courseToMarkdown, getCourseExport } from "@/lib/db/export";

export const runtime = "nodejs";

function slug(title: string) {
  return (
    title
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 60) || "trilha"
  );
}

/** GET /api/courses/[id]/export?format=json|md — baixa a trilha como arquivo. */
export async function GET(request: Request, ctx: RouteContext<"/api/courses/[id]/export">) {
  const id = Number((await ctx.params).id);
  if (!Number.isInteger(id)) return Response.json({ error: "ID de trilha inválido." }, { status: 400 });

  const format = new URL(request.url).searchParams.get("format") ?? "json";
  if (format !== "json" && format !== "md") {
    return Response.json({ error: 'Formato deve ser "json" ou "md".' }, { status: 400 });
  }

  let data: Awaited<ReturnType<typeof getCourseExport>>;
  try {
    data = await getCourseExport(id);
  } catch (e) {
    return serverError("courses/export", e);
  }
  if (!data) return jsonError("Trilha não encontrada.", 404);

  const name = slug(data.course.title);
  const [body, type, file] =
    format === "json"
      ? [JSON.stringify(data, null, 2), "application/json", `${name}.json`]
      : [courseToMarkdown(data), "text/markdown", `${name}-resumo.md`];

  return new Response(body, {
    headers: {
      "content-type": `${type}; charset=utf-8`,
      "content-disposition": `attachment; filename="${file}"`,
    },
  });
}
