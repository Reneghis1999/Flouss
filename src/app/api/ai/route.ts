import { getAIStatus, readAIConfig } from "@/ai/server/config";
import { fail, openRequest } from "@/ai/server/guard";
import { PROVIDERS, ProviderError } from "@/ai/server/provider";
import { chatRequestSchema, type ChatEvent } from "@/ai/types";
import { AI_ENABLED } from "@/lib/app";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/** L'assistant est-il configuré, et chez quel fournisseur ? Aucune valeur secrète n'est renvoyée. */
export function GET() {
  return Response.json(getAIStatus(AI_ENABLED ? readAIConfig() : null), { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const opened = await openRequest(request);
  if (opened instanceof Response) return opened;
  const { config, payload } = opened;
  const parsed = chatRequestSchema.safeParse(payload);
  if (!parsed.success) return fail("bad_request", 400);

  const abort = new AbortController();
  request.signal.addEventListener("abort", () => abort.abort(), { once: true });
  const events = PROVIDERS[config.provider](config, parsed.data, abort.signal);
  const encoder = new TextEncoder();

  // Un événement JSON par ligne. Rien n'est conservé : ni la question, ni les résultats, ni la réponse.
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: ChatEvent) => controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
      try {
        for await (const event of events) send(event);
      } catch (error) {
        if (!abort.signal.aborted) {
          const code = error instanceof ProviderError ? error.code : "unknown";
          // Le détail technique reste dans les journaux du serveur, sans le contenu de la conversation.
          console.error(`[FLOUSS AI] ${config.provider}/${config.model} → ${code}`, error instanceof Error ? error.message : "");
          send({ type: "error", code });
        }
      } finally {
        try {
          controller.close();
        } catch {
          // Le navigateur a déjà fermé la connexion.
        }
      }
    },
    cancel: () => abort.abort(),
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store, no-transform" },
  });
}
