import type { StoredMessage } from "@/ai/types";
import { db } from "@/database/db";
import type { Conversation } from "@/types";
import { createId } from "@/utils/id";

/* L'historique de FLOUSS AI ne vit que sur l'appareil : le serveur n'en garde aucune trace. */

const TITLE_LENGTH = 60;

export const listConversations = (): Promise<Conversation[]> =>
  db.conversations.orderBy("updatedAt").reverse().toArray();

export async function readMessages(conversationId: string): Promise<StoredMessage[]> {
  const messages = await db.messages.where("conversationId").equals(conversationId).toArray();
  return messages.sort((a, b) => a.createdAt - b.createdAt);
}

export async function startConversation(firstQuestion: string): Promise<Conversation> {
  const now = Date.now();
  const title = firstQuestion.length > TITLE_LENGTH ? `${firstQuestion.slice(0, TITLE_LENGTH - 1).trimEnd()}…` : firstQuestion;
  const conversation: Conversation = { id: createId(), title, createdAt: now, updatedAt: now };
  await db.conversations.add(conversation);
  return conversation;
}

export async function addMessage(message: Omit<StoredMessage, "id" | "createdAt">): Promise<StoredMessage> {
  const stored: StoredMessage = { ...message, id: createId(), createdAt: Date.now() };
  await db.transaction("rw", db.conversations, db.messages, async () => {
    // Conversation supprimée pendant que la réponse arrivait : ne pas laisser de message orphelin.
    if (!(await db.conversations.update(message.conversationId, { updatedAt: stored.createdAt }))) return;
    await db.messages.add(stored);
  });
  return stored;
}

export async function deleteConversation(id: string): Promise<void> {
  await db.transaction("rw", db.conversations, db.messages, async () => {
    await db.messages.where("conversationId").equals(id).delete();
    await db.conversations.delete(id);
  });
}

export async function deleteAllConversations(): Promise<void> {
  await db.transaction("rw", db.conversations, db.messages, async () => {
    await db.messages.clear();
    await db.conversations.clear();
  });
}
