"use client";

import { usePathname } from "next/navigation";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { useAppData, useAppDataState } from "@/hooks/use-app-data";
import { deleteTransaction, restoreTransaction } from "@/services/transactions";
import type { Transaction } from "@/types";
import { TransactionActions } from "./transaction-actions";
import { TransactionFields } from "./transaction-fields";
import { TypeSwitch } from "./type-switch";
import { useTransactionForm, type TransactionDefaults } from "./use-transaction-form";

interface TransactionSheetApi {
  /** Nouvelle dépense, sauf si `defaults.type` demande un revenu. */
  openNew: (defaults?: TransactionDefaults) => void;
  /** Nouvelle transaction, micro déjà ouvert. */
  openVoice: () => void;
  openEdit: (transaction: Transaction) => void;
}

const TransactionSheetContext = createContext<TransactionSheetApi | null>(null);

export function useTransactionSheet(): TransactionSheetApi {
  const api = useContext(TransactionSheetContext);
  if (!api) throw new Error("useTransactionSheet doit être utilisé dans <TransactionSheetProvider>.");
  return api;
}

interface Target {
  /** Absente : nouvelle transaction. */
  transaction?: Transaction;
  defaults?: TransactionDefaults;
  /** Écoute dès l'ouverture. */
  voice?: boolean;
}

function TransactionSheet({
  target: { transaction, defaults, voice },
  open,
  onClose,
  onResume,
}: {
  target: Target;
  open: boolean;
  onClose: () => void;
  /** Rouvre le formulaire avec la saisie en cours. */
  onResume: (target: Target) => void;
}) {
  const { money, categoryMap } = useAppData();
  const formId = useId();
  const form = useTransactionForm({ transaction, defaults, onSaved: onClose });
  const [confirming, setConfirming] = useState(false);
  const income = form.type === "income";

  /** Fermer sans enregistrer ne doit jamais faire disparaître une saisie en silence. */
  function dismiss() {
    onClose();
    if (!form.unsaved) return;
    const { draft, incomplete } = form;
    toast.warning(
      transaction
        ? "Modification pas encore enregistrée"
        : `Pas encore ${income ? "enregistré" : "enregistrée"} : ${money.format(form.amount ?? 0)}`,
      {
        duration: 10_000,
        action: incomplete
          ? { label: "Reprendre", onClick: () => onResume({ transaction, defaults: draft }) }
          : { label: "Enregistrer", onClick: () => void form.submit("late") },
      },
    );
  }

  async function remove(target: Transaction) {
    if (!(await attempt(() => deleteTransaction(target.id)))) return;
    onClose();
    toast(target.type === "income" ? "Revenu supprimé." : "Dépense supprimée.", {
      action: { label: "Annuler", onClick: () => void attempt(() => restoreTransaction(target)) },
    });
  }

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && dismiss()}
      title={transaction ? (income ? "Modifier le revenu" : "Modifier la dépense") : income ? "Nouveau revenu" : "Nouvelle dépense"}
      heading={transaction ? undefined : <TypeSwitch value={form.type} onChange={form.setType} className="max-w-64" />}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        // Modification, ou montant déjà choisi : le clavier cacherait les champs utiles.
        if (!transaction && !defaults?.amount && !voice) form.focusAmount();
        else (event.currentTarget as HTMLElement | null)?.focus();
      }}
      footer={
        <TransactionActions form={form} formId={formId} onDelete={transaction ? () => setConfirming(true) : undefined} />
      }
    >
      <form
        id={formId}
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          void form.submit();
        }}
      >
        <TransactionFields form={form} voice={voice} />
      </form>
      {transaction && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title={income ? "Supprimer ce revenu ?" : "Supprimer cette dépense ?"}
          description={`${money.format(transaction.amount)} · ${transaction.description || categoryMap.get(transaction.categoryId)?.name}`}
          confirmLabel="Supprimer"
          onConfirm={() => void remove(transaction)}
        />
      )}
    </SheetPanel>
  );
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** Rend le formulaire accessible depuis n'importe quel écran, avec N (dépense) et R (revenu) sur ordinateur. */
export function TransactionSheetProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ready = useAppDataState().status === "ready";
  const [sheet, setSheet] = useState<{ key: number; open: boolean; target: Target }>({ key: 0, open: false, target: {} });

  const show = useCallback((target: Target) => setSheet(({ key }) => ({ key: key + 1, open: true, target })), []);
  const close = useCallback(() => setSheet((current) => ({ ...current, open: false })), []);

  const openNew = useCallback(
    (defaults?: TransactionDefaults) => {
      // Sur la page « Ajouter », le formulaire est déjà là : on y place le curseur.
      const field =
        !defaults && pathname.startsWith("/ajouter") ? document.querySelector<HTMLInputElement>("#contenu form input") : null;
      if (field) field.focus();
      else show({ defaults });
    },
    [pathname, show],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase();
      if ((key !== "n" && key !== "r") || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target) || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      event.preventDefault();
      openNew(key === "r" ? { type: "income" } : undefined);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openNew]);

  const api = useMemo(() => ({ openNew, openVoice: () => show({ voice: true }), openEdit: (transaction: Transaction) => show({ transaction }) }), [openNew, show]);

  return (
    <TransactionSheetContext value={api}>
      {children}
      {ready && sheet.key > 0 && (
        <TransactionSheet key={sheet.key} target={sheet.target} open={sheet.open} onClose={close} onResume={show} />
      )}
    </TransactionSheetContext>
  );
}
