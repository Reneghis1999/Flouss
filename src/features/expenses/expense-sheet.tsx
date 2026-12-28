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
import { deleteExpense, restoreExpense } from "@/services/expenses";
import type { Expense } from "@/types";
import { ExpenseActions } from "./expense-actions";
import { ExpenseFields } from "./expense-fields";
import { useExpenseForm, type ExpenseDefaults } from "./use-expense-form";

interface ExpenseSheetApi {
  openNew: (defaults?: ExpenseDefaults) => void;
  openEdit: (expense: Expense) => void;
}

const ExpenseSheetContext = createContext<ExpenseSheetApi | null>(null);

export function useExpenseSheet(): ExpenseSheetApi {
  const api = useContext(ExpenseSheetContext);
  if (!api) throw new Error("useExpenseSheet doit être utilisé dans <ExpenseSheetProvider>.");
  return api;
}

type Target = { expense: Expense } | { defaults?: ExpenseDefaults };

function ExpenseSheet({ target, open, onClose }: { target: Target; open: boolean; onClose: () => void }) {
  const { money, categoryMap } = useAppData();
  const formId = useId();
  const expense = "expense" in target ? target.expense : undefined;
  const defaults = "defaults" in target ? target.defaults : undefined;
  const form = useExpenseForm({ expense, defaults, onSaved: onClose });
  const [confirming, setConfirming] = useState(false);

  /** Fermer sans enregistrer ne doit jamais faire disparaître une dépense en silence. */
  function dismiss() {
    onClose();
    if (!form.unsaved) return;
    toast.warning(expense ? "Modification pas encore enregistrée" : `Pas encore enregistrée : ${money.format(form.amount ?? 0)}`, {
      duration: 10_000,
      action: { label: "Enregistrer", onClick: () => void form.submit("late") },
    });
  }

  async function remove(target: Expense) {
    if (!(await attempt(() => deleteExpense(target.id)))) return;
    onClose();
    toast("Dépense supprimée.", {
      action: { label: "Annuler", onClick: () => void attempt(() => restoreExpense(target)) },
    });
  }

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && dismiss()}
      title={expense ? "Modifier la dépense" : "Nouvelle dépense"}
      onOpenAutoFocus={(event) => {
        event.preventDefault();
        // Modification, ou montant déjà choisi : le clavier cacherait les champs utiles.
        if (!expense && !defaults?.amount) form.focusAmount();
        else (event.currentTarget as HTMLElement | null)?.focus();
      }}
      footer={
        <ExpenseActions form={form} formId={formId} onDelete={expense ? () => setConfirming(true) : undefined} />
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
        <ExpenseFields form={form} />
      </form>
      {expense && (
        <ConfirmDialog
          open={confirming}
          onOpenChange={setConfirming}
          title="Supprimer cette dépense ?"
          description={`${money.format(expense.amount)} · ${expense.description || categoryMap.get(expense.categoryId)?.name}`}
          confirmLabel="Supprimer"
          onConfirm={() => void remove(expense)}
        />
      )}
    </SheetPanel>
  );
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/** Rend le formulaire accessible depuis n'importe quel écran, avec la touche N sur ordinateur. */
export function ExpenseSheetProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const ready = useAppDataState().status === "ready";
  const [sheet, setSheet] = useState<{ key: number; open: boolean; target: Target }>({ key: 0, open: false, target: {} });

  const show = useCallback((target: Target) => setSheet(({ key }) => ({ key: key + 1, open: true, target })), []);
  const close = useCallback(() => setSheet((current) => ({ ...current, open: false })), []);

  const openNew = useCallback(
    (defaults?: ExpenseDefaults) => {
      // Sur la page « Ajouter », le formulaire est déjà là : on y place le curseur.
      const field = pathname === "/ajouter" ? document.querySelector<HTMLInputElement>("#contenu form input") : null;
      if (field) field.focus();
      else show({ defaults });
    },
    [pathname, show],
  );

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key.toLowerCase() !== "n" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (isTyping(event.target) || document.querySelector('[role="dialog"], [role="alertdialog"]')) return;
      event.preventDefault();
      openNew();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [openNew]);

  const api = useMemo(() => ({ openNew, openEdit: (expense: Expense) => show({ expense }) }), [openNew, show]);

  return (
    <ExpenseSheetContext value={api}>
      {children}
      {ready && sheet.key > 0 && (
        <ExpenseSheet key={sheet.key} target={sheet.target} open={sheet.open} onClose={close} />
      )}
    </ExpenseSheetContext>
  );
}
