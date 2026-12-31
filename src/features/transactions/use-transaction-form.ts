"use client";

import { useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { attempt } from "@/components/common/notify";
import { useAppData } from "@/hooks/use-app-data";
import { requestPersistentStorage } from "@/pwa/storage";
import { addTransaction, deleteTransaction, updateTransaction } from "@/services/transactions";
import { sortCategoriesByUsage } from "@/services/usage";
import type { Category, PaymentMethod, Transaction, TransactionInput, TransactionType } from "@/types";

export type TransactionDefaults = Partial<Omit<TransactionInput, "amount">> & {
  type?: TransactionType;
  amount?: number | null;
};

/** Catégorie utilisée quand rien n'est choisi : un montant suffit pour noter une dépense. */
const FALLBACK_CATEGORY_ID = "cat-autres";
/** Fourre-tout, toujours affichés en dernier. */
const LAST_IDS = new Set([FALLBACK_CATEGORY_ID, "rev-autres"]);

export interface TransactionErrors {
  amount?: string;
  category?: string;
  date?: string;
}

interface Options {
  /** Transaction à modifier. Absente : nouvelle transaction. */
  transaction?: Transaction;
  /** Valeurs de départ. Pour une modification, elles remplacent celles enregistrées. */
  defaults?: TransactionDefaults;
  /** Appelé après un enregistrement réussi, sauf avec « et une autre ». */
  onSaved?: () => void;
}

/** Ce que chaque type retient pour lui : passer de l'un à l'autre ne mélange pas les choix. */
interface Choice {
  categoryId: string | null;
  paymentMethod: PaymentMethod | null;
}

export function useTransactionForm({ transaction, defaults, onSaved }: Options) {
  const { expenseCategories, incomeCategories, categoryMap, transactions, settings, today, money } = useAppData();
  const initial = { ...transaction, ...defaults };
  const initialType = initial.type ?? "expense";

  const [type, setType] = useState<TransactionType>(initialType);
  const [amount, setAmount] = useState<number | null>(initial.amount ?? null);
  const [choices, setChoices] = useState<Record<TransactionType, Choice>>(() => {
    const start = (kind: TransactionType, usualMethod: PaymentMethod | null): Choice => {
      if (kind !== initialType) return { categoryId: null, paymentMethod: usualMethod };
      const method = initial.paymentMethod;
      return { categoryId: initial.categoryId ?? null, paymentMethod: method === undefined ? usualMethod : method };
    };
    // Le mode de paiement par défaut concerne les dépenses : rien ne dit comment un revenu arrive.
    return { expense: start("expense", settings.defaultPaymentMethod), income: start("income", null) };
  });
  const [description, setDescription] = useState(initial.description ?? "");
  // « Aujourd'hui » reste aujourd'hui même si minuit passe pendant la saisie.
  const [chosenDate, setChosenDate] = useState<string | null>(initial.date ?? null);
  const [errors, setErrors] = useState<TransactionErrors>({});
  const [saving, setSaving] = useState(false);
  const id = useId();
  const amountId = `${id}-montant`;
  const categoriesId = `${id}-categorie`;

  const income = type === "income";
  const { categoryId, paymentMethod } = choices[type];
  const choose = (patch: Partial<Choice>) => setChoices((all) => ({ ...all, [type]: { ...all[type], ...patch } }));

  const date = chosenDate ?? today;
  // La source d'un revenu se choisit toujours : la deviner fausserait la répartition des revenus.
  const fallbackCategory = income ? undefined : categoryMap.get(FALLBACK_CATEGORY_ID);
  const effectiveCategoryId = categoryId ?? fallbackCategory?.id ?? null;
  /** Quelque chose serait perdu si le formulaire se fermait maintenant. */
  const unsaved = transaction
    ? amount !== transaction.amount ||
      categoryId !== transaction.categoryId ||
      description !== transaction.description ||
      date !== transaction.date ||
      paymentMethod !== transaction.paymentMethod
    : Boolean(amount);

  // L'ordre est figé à l'ouverture : les catégories ne doivent pas bouger sous le doigt.
  // « Autres » reste en dernier : elle reçoit déjà ce qui n'est pas classé.
  const [order] = useState(() => {
    const choices = [...expenseCategories, ...incomeCategories].filter((c) => !LAST_IDS.has(c.id));
    return sortCategoriesByUsage(choices, transactions, today).map((c) => c.id);
  });
  const categories = useMemo(() => {
    const available = income ? incomeCategories : expenseCategories;
    const byId = new Map<string, Category>(available.map((c) => [c.id, c]));
    const known = new Set(order);
    return [...order.flatMap((id) => byId.get(id) ?? []), ...available.filter((c) => !known.has(c.id))];
  }, [order, income, incomeCategories, expenseCategories]);

  const focusAmount = () => document.getElementById(amountId)?.focus();
  /** Ferme le clavier pour découvrir le reste du formulaire. */
  const blurAmount = () => document.getElementById(amountId)?.blur();

  function validate(): TransactionErrors {
    const next: TransactionErrors = {};
    if (!amount) next.amount = income ? "Saisis le montant reçu." : "Saisis le montant dépensé.";
    if (!effectiveCategoryId || !categoryMap.has(effectiveCategoryId)) {
      next.category = income ? "Choisis d'où vient cet argent." : "Choisis une catégorie.";
    }
    // Une transaction future déjà enregistrée (importée) reste modifiable telle quelle.
    if (!date) next.date = "Choisis une date.";
    else if (date > today && date !== transaction?.date) next.date = "La date ne peut pas être dans le futur.";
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

    const input: TransactionInput = { amount, categoryId: effectiveCategoryId, description, date, paymentMethod };
    const label = `${income ? money.signed(amount) : money.format(amount)} · ${categoryMap.get(effectiveCategoryId)?.name}`;
    setSaving(true);
    const saved = await attempt(async () => {
      if (transaction) {
        await updateTransaction(transaction.id, input);
        toast.success(`${income ? "Revenu modifié" : "Dépense modifiée"} : ${label}`);
        return;
      }
      const created = await addTransaction(type, input);
      navigator.vibrate?.(12);
      toast.success(`${income ? "Revenu enregistré" : "Enregistré"} : ${label}`, {
        action: { label: "Annuler", onClick: () => void attempt(() => deleteTransaction(created.id)) },
      });
      void requestPersistentStorage();
    });
    setSaving(false);
    if (!saved) return;

    if (!transaction) {
      setAmount(null);
      choose({ categoryId: null });
      setDescription("");
      setErrors({});
    }
    if (mode === "another") focusAmount();
    else if (mode === "close") onSaved?.();
  }

  /** Remplace la saisie en cours par une autre, dictée par exemple. L'utilisateur la vérifie avant d'enregistrer. */
  function fill(values: TransactionDefaults) {
    const kind = values.type ?? type;
    setType(kind);
    setAmount(values.amount ?? null);
    setChoices((all) => ({
      ...all,
      [kind]: { categoryId: values.categoryId ?? null, paymentMethod: values.paymentMethod ?? all[kind].paymentMethod },
    }));
    setDescription(values.description ?? "");
    setChosenDate(values.date ?? null);
    setErrors({});
  }

  return {
    isEditing: Boolean(transaction),
    fill,
    type,
    setType: (value: TransactionType) => {
      setType(value);
      setErrors({});
    },
    amount,
    setAmount: (value: number | null) => {
      setAmount(value);
      if (value) setErrors((e) => ({ ...e, amount: undefined }));
    },
    categoryId,
    setCategoryId: (id: string) => {
      choose({ categoryId: id });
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
    setPaymentMethod: (method: PaymentMethod | null) => choose({ paymentMethod: method }),
    categories,
    fallbackCategory,
    unsaved,
    /** Il manque quelque chose : enregistrer sans rouvrir le formulaire est impossible. */
    incomplete: Object.keys(validate()).length > 0,
    /** Saisie en cours, pour rouvrir le formulaire là où il en était. */
    draft: { type, amount, categoryId: categoryId ?? undefined, description, date, paymentMethod } satisfies TransactionDefaults,
    errors,
    saving,
    submit,
    amountId,
    categoriesId,
    focusAmount,
    blurAmount,
  };
}

export type TransactionFormState = ReturnType<typeof useTransactionForm>;
