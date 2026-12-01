import { getAiStatus } from "@/lib/ai/provider";

export const runtime = "nodejs";

/** GET /api/ai/status — se há chave configurada, o modelo principal e o tipo da chave (nunca a chave). */
export async function GET() {
  return Response.json(await getAiStatus());
}
