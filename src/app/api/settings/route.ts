import { z } from "zod";
import { jsonError, serverError } from "@/lib/api";
import { getSettings, updateSettings } from "@/lib/db/queries";
import { ACCENT_COLORS } from "@/lib/db/schema";
import { rateLimit } from "@/lib/security/rate-limit";

export const runtime = "nodejs";

const volume = z.number().int().min(0).max(100);
/** String vazia ou null limpa o valor salvo. */
const optionalToken = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .regex(/^[\w.-]*$/, "Use apenas letras, números, ponto, hífen ou sublinhado.")
    .transform((v) => v || null)
    .nullable();

const PatchSchema = z
  .object({
    accentColor: z.enum(ACCENT_COLORS),
    fontScale: z.enum(["normal", "large"]),
    dailyGoalXp: z.number().int().min(10).max(500),
    reducedMotion: z.boolean(),
    soundEnabled: z.boolean(),
    sfxVolume: volume,
    musicEnabled: z.boolean(),
    musicVolume: volume,
    customGeminiApiKey: optionalToken(200).refine((v) => v === null || v.length >= 20, "Chave de API inválida."),
    customGeminiModel: optionalToken(80),
  })
  .partial()
  .strict();

export async function GET() {
  try {
    return Response.json({ settings: await getSettings() });
  } catch (e) {
    return serverError("settings/get", e);
  }
}

export async function PATCH(request: Request) {
  const limited = rateLimit(request, "mutation");
  if (limited) return limited;

  const parsed = PatchSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(z.prettifyError(parsed.error), 400);
  try {
    return Response.json({ settings: await updateSettings(parsed.data) });
  } catch (e) {
    return serverError("settings/patch", e);
  }
}
