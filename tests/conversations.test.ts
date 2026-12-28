import { beforeEach, describe, expect, it } from "vitest";
import { db } from "@/database/db";
import {
  addMessage,
  deleteAllConversations,
  deleteConversation,
  listConversations,
  readMessages,
  startConversation,
} from "@/services/conversations";

beforeEach(() => deleteAllConversations());

const say = (conversationId: string, text: string) =>
  addMessage({ conversationId, role: "user", text, cards: [], unverifiedAmounts: [] });

describe("conversations locales", () => {
  it("garde les messages dans l'ordre et remonte la conversation active", async () => {
    const first = await startConversation("Où est passé mon argent ?");
    const second = await startConversation("Fais-moi le bilan de ce mois.");
    await new Promise((resolve) => setTimeout(resolve, 5));
    await say(first.id, "un");
    await new Promise((resolve) => setTimeout(resolve, 5));
    await say(first.id, "deux");
    expect((await readMessages(first.id)).map((m) => m.text)).toEqual(["un", "deux"]);
    expect((await listConversations()).map((c) => c.id)).toEqual([first.id, second.id]);
  });

  it("raccourcit les titres trop longs", async () => {
    const { title } = await startConversation("a".repeat(200));
    expect(title).toHaveLength(60);
    expect(title.endsWith("…")).toBe(true);
  });

  it("supprime une conversation avec ses messages, sans toucher aux autres", async () => {
    const kept = await startConversation("À garder");
    const gone = await startConversation("À supprimer");
    await say(kept.id, "reste");
    await say(gone.id, "part");
    await deleteConversation(gone.id);
    expect(await readMessages(gone.id)).toEqual([]);
    expect(await readMessages(kept.id)).toHaveLength(1);
  });

  it("n'enregistre pas de message orphelin", async () => {
    const { id } = await startConversation("Supprimée pendant la réponse");
    await deleteConversation(id);
    await say(id, "trop tard");
    expect(await db.messages.count()).toBe(0);
  });

  it("efface tout sur demande", async () => {
    await say((await startConversation("Une")).id, "x");
    await deleteAllConversations();
    expect(await db.conversations.count()).toBe(0);
    expect(await db.messages.count()).toBe(0);
  });
});
