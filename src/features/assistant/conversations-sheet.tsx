"use client";

import { MessageCircle, Trash2 } from "lucide-react";
import { useState } from "react";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { useLiveQuery } from "@/hooks/use-live-query";
import { cn } from "@/lib/utils";
import { deleteConversation, listConversations } from "@/services/conversations";
import type { Conversation } from "@/types";
import { formatTimestamp } from "@/utils/dates";

export function ConversationsSheet({
  open,
  onOpenChange,
  currentId,
  onSelect,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  currentId: string | null;
  onSelect: (id: string | null) => void;
}) {
  const conversations = useLiveQuery(listConversations).data ?? [];
  const [target, setTarget] = useState<Conversation | null>(null);

  return (
    <SheetPanel
      open={open}
      onOpenChange={onOpenChange}
      title="Conversations"
      description="Enregistrées uniquement sur cet appareil."
      onOpenAutoFocus={(event) => event.preventDefault()}
    >
      {conversations.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">Tes échanges avec FLOUSS AI apparaîtront ici.</p>
      ) : (
        <ul className="-mx-2">
          {conversations.map((conversation) => (
            <li key={conversation.id} className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  onSelect(conversation.id);
                  onOpenChange(false);
                }}
                aria-current={conversation.id === currentId ? "true" : undefined}
                className="focus-ring flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-accent"
              >
                <MessageCircle className={cn("size-5 shrink-0", conversation.id === currentId ? "text-brand-text" : "text-muted-foreground")} aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate font-medium">{conversation.title}</span>
                  <span className="block text-sm text-muted-foreground">{formatTimestamp(conversation.updatedAt)}</span>
                </span>
              </button>
              <button
                type="button"
                aria-label={`Supprimer la conversation ${conversation.title}`}
                onClick={() => setTarget(conversation)}
                className="focus-ring grid size-11 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-accent hover:text-brand-text"
              >
                <Trash2 className="size-5" aria-hidden />
              </button>
            </li>
          ))}
        </ul>
      )}
      <ConfirmDialog
        open={target !== null}
        onOpenChange={(next) => !next && setTarget(null)}
        title="Supprimer cette conversation ?"
        description={target ? `« ${target.title} » sera effacée de cet appareil. Tes transactions ne changent pas.` : ""}
        confirmLabel="Supprimer"
        onConfirm={() => {
          if (!target) return;
          if (target.id === currentId) onSelect(null);
          void attempt(() => deleteConversation(target.id));
        }}
      />
    </SheetPanel>
  );
}
