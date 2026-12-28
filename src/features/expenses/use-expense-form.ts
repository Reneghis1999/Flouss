"use client";

import { useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { attempt } from "@/components/common/notify";
import { useAppData } from "@/hooks/use-app-data";
import { requestPersistentStorage } from "@/pwa/storage";
import { addExpense, deleteExpense, updateExpense } from "@/services/expenses";
import { sortCategoriesByUsage } from "@/services/usage";
import type { Expense, ExpenseInput, PaymentMethod } from "@/types";

export type ExpenseDefaults = Partial<Omit<ExpenseInput, "amount">> & { amount?: number };

/** Catégorie utilisée quand rien n'est choisi : un montant suffit pour enregistrer. */
const FALLBACK_CATEGORY_ID = "cat-autres";

export interface ExpenseErrors {
  amount?: string;
  category?: string;
  date?: string;
}

interface Options {
  /** Dépense à modifier. Absente : nouvelle dépense. */
  expense?: Expense;
  defaults?: ExpenseDefaults;
  /** Appelé après un enregistrement réussi, sauf avec « et une autre ». */
  onSaved?: () => void;
}

export function useExpenseForm({ expense, defaults, onSaved }: Options) {
  const { categories, categoryMap, expenses, settings, today, money } = useAppData();
  const initial = expense ?? defaults;

  const [amount, setAmount] = useState<number | null>(initial?.amount ?? null);
  const [categoryId, setCategoryId] = useState<string | null>(initial?.categoryId ?? null);
  const [description, setDescription] = useState(initial?.description ?? "");
  // « Aujourd'hui » reste aujourd'hui même si minuit passe pendant la saisie.
  const [chosenDate, setChosenDate] = useState<string | null>(initial?.date ?? null);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod | null>(
    expense ? expense.paymentMethod : (defaults?.paymentMethod ?? settings.defaultPaymentMethod),
  );
  const [errors, setErrors] = useState<ExpenseErrors>({});
  const [saving, setSaving] = useState(false);
  const id = useId();
  const amountId = `${id}-montant`;
  const categoriesId = `${id}-categorie`;

  const date = chosenDate ?? today;
  const fallbackCategory = categoryMap.get(FALLBACK_CATEGORY_ID);
  const effectiveCategoryId = categoryId ?? fallbackCategory?.id ?? null;
  /** Quelque chose serait perdu si le formulaire se fermait maintenant. */
  const unsaved = expense
    ? amount !== expense.amount ||
      categoryId !== expense.categoryId ||
      description !== expense.description ||
      date !== expense.date ||
      paymentMethod !== expense.paymentMethod
    : Boolean(amount);
  // L'ordre est figé à l'ouverture : les catégories ne doivent pas bouger sous le doigt.
  // « Autres » reste en dernier : elle reçoit déjà ce qui n'est pas classé.
  const [order] = useState(() => {
    const choices = categories.filter((c) => c.id !== FALLBACK_CATEGORY_ID);
    return sortCategoriesByUsage(choices, expenses, today).map((c) => c.id);
  });
  const sortedCategories = useMemo(() => {
    const known = new Set(order);
    return [
      ...order.flatMap((id) => categoryMap.get(id) ?? []),
      ...categories.filter((c) => !known.has(c.id)),
    ];
  }, [order, categories, categoryMap]);

  const focusAmount = () => document.getElementById(amountId)?.focus();
  /** Ferme le clavier pour découvrir le reste du formulaire. */
  const blurAmount = () => document.getElementById(amountId)?.blur();

  function validate(): ExpenseErrors {
    const next: ExpenseErrors = {};
    if (!amount) next.amount = "Saisis le montant dépensé.";
    if (!effectiveCategoryId || !categoryMap.has(effectiveCategoryId)) next.category = "Choisis une catégorie.";
    // Une dépense future déjà enregistrée (importée) reste modifiable telle quelle.
    if (!date) next.date = "Choisis une date.";
    else if (date > today && date !== expense?.date) next.date = "La date ne peut pas être dans le futur.";
    return next;
  }

  /** « late » : enregistrement demandé depuis le rappel, une fois le formulaire déjà fermé. */
  async function submit(mode: "close" | "another" | "late" = "close") {
    if (saving) return;
    const problems = validate();
    setErrors(problems);
    if (problems.amount) {
      focusAmount();
      return;
    }
    if (problems.category) {
      blurAmount();
      document.getElementById(categoriesId)?.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }
    if (problems.date || !amount || !effectiveCategoryId) return;

    const input: ExpenseInput = { amount, categoryId: effectiveCategoryId, description, date, paymentMethod };
    const label = `${money.format(amount)} · ${categoryMap.get(effectiveCategoryId)?.name}`;
    setSaving(true);
    const saved = await attempt(async () => {
      if (expense) {
        await updateExpense(expense.id, input);
        toast.success(`Dépense modifiée : ${label}`);
        return;
      }
      const created = await addExpense(input);
      navigator.vibrate?.(12);
      toast.success(`Enregistré : ${label}`, {
        action: { label: "Annuler", onClick: () => void attempt(() => deleteExpense(created.id)) },
      });
      void requestPersistentStorage();
    });
    setSaving(false);
    if (!saved) return;

    if (!expense) {
      setAmount(null);
      setCategoryId(null);
      setDescription("");
      setErrors({});
    }
    if (mode === "another") focusAmount();
    else if (mode === "close") onSaved?.();
  }

  return {
    isEditing: Boolean(expense),
    amount,
    setAmount: (value: number | null) => {
      setAmount(value);
      if (value) setErrors((e) => ({ ...e, amount: undefined }));
    },
    categoryId,
    setCategoryId: (id: string) => {
      setCategoryId(id);
      setErrors((e) => ({ ...e, category: undefined }));
    },
    description,
    setDescription,
    date,
    setDate: (value: string) => {
      setChosenDate(value);
      setErrors((e) => ({ ...e, date: undefined }));
    },
    paymentMethod,
    setPaymentMethod,
    categories: sortedCategories,
    fallbackCategory,
    unsaved,
    errors,
    saving,
    submit,
    amountId,
    categoriesId,
    focusAmount,
    blurAmount,
  };
}

export type ExpenseFormState = ReturnType<typeof useExpenseForm>;
