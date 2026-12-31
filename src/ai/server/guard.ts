import { AI_ENABLED } from "@/lib/app";
import type { ChatErrorCode, ChatEvent } from "../types";
import { readAIConfig, type AIConfig } from "./config";
import { createRateLimiter } from "./rate-limit";

const MAX_BODY_BYTES = 300_000;
// Une question peut demander plusieurs allers-retours : 40 requêtes ≈ 15 questions par minute.
const allow = createRateLimiter(40, 60_000);

export const fail = (code: ChatErrorCode, status: number) => Response.json({ type: "error", code } satisfies ChatEvent, { status });

/** Contrôles communs aux routes d'IA. Renvoie la configuration et le JSON reçu, ou la réponse d'erreur. */
export async function openRequest(request: Request): Promise<{ config: AIConfig; payload: unknown } | Response> {
  const config = AI_ENABLED ? readAIConfig() : null;
  if (!config) return fail("not_configured", 503);

  // La route consomme le quota de la clé : seules les pages de l'application peuvent l'appeler depuis un navigateur.
  const site = request.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return fail("bad_request", 403);

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "local";
  if (!allow(ip)) return fail("rate_limited", 429);

  const body = await request.text();
  if (body.length > MAX_BODY_BYTES) return fail("bad_request", 413);
  try {
    return { config, payload: JSON.parse(body) };
  } catch {
    return fail("bad_request", 400);
  }
}
