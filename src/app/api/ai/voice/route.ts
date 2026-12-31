import { fail, openRequest } from "@/ai/server/guard";
import { ProviderError } from "@/ai/server/provider";
import { guessVoiceEntry } from "@/ai/server/voice";
import { voiceRequestSchema } from "@/ai/types";

export const dynamic = "force-dynamic";
export const maxDuration = 15;

/** Comprend la phrase d'une note vocale. Rien n'est conservé. */
export async function POST(request: Request) {
  const opened = await openRequest(request);
  if (opened instanceof Response) return opened;
  const { config, payload } = opened;
  // Seul Gemini est branché ici. Avec un autre fournisseur, l'appareil garde ses propres règles.
  if (config.provider !== "gemini") return fail("not_configured", 503);
  const parsed = voiceRequestSchema.safeParse(payload);
  if (!parsed.success) return fail("bad_request", 400);
  try {
    return Response.json(await guessVoiceEntry(config, parsed.data, request.signal), { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    const code = error instanceof ProviderError ? error.code : "unknown";
    // Jamais la phrase dictée dans les journaux.
    if (!request.signal.aborted) console.error(`[FLOUSS AI] note vocale → ${code}`);
    return fail(code, code === "rate_limited" ? 429 : 502);
  }
}
