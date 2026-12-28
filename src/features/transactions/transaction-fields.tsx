"use client";

import { CalendarDays, ChevronDown } from "lucide-react";
import { useId, useState } from "react";
import { AmountInput } from "@/components/common/amount-input";
import { CategoryIcon } from "@/components/common/category-icon";
import { Chip } from "@/components/common/chip";
import { Input } from "@/components/ui/input";
import { useAppData } from "@/hooks/use-app-data";
import { PAYMENT_LABELS } from "@/lib/payment-methods";
import { cn } from "@/lib/utils";
import { MAX_DESCRIPTION_LENGTH } from "@/services/transactions";
import { PAYMENT_METHODS, type TransactionType } from "@/types";
import { addDays, formatDayShort } from "@/utils/dates";
import { QUICK_AMOUNTS, currencyLabel } from "@/utils/money";
import { formatInteger } from "@/utils/text";
import type { TransactionFormState } from "./use-transaction-form";

function FieldError({ id, children }: { id: string; children?: string }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="mt-2 text-sm font-medium text-brand-text">
      {children}
    </p>
  );
}

const LABELS: Record<TransactionType, { amount: string; category: string; date: string; method: string; example: string }> = {
  expense: {
    amount: "Montant dépensé",
    category: "Catégorie",
    date: "Date",
    method: "Mode de paiement",
    example: "Ex. taxi, déjeuner, recharge",
  },
  income: {
    amount: "Montant reçu",
    category: "Source du revenu",
    date: "Date de réception",
    method: "Mode de réception",
    example: "Ex. salaire de décembre, client",
  },
};

const legend = "mb-2.5 text-sm font-medium text-muted-foreground";

export function TransactionFields({ form }: { form: TransactionFormState }) {
  const { settings, today } = useAppData();
  const income = form.type === "income";
  const labels = LABELS[form.type];
  const id = useId();
  const yesterday = addDays(today, -1);
  const otherDate = form.date !== today && form.date !== yesterday;
  // Montant et catégorie suffisent ; le reste ne s'ouvre qu'à la demande, ou pour corriger.
  const [detailsOpen, setShowDetails] = useState(form.isEditing);
  const showDetails = detailsOpen || Boolean(form.errors.date);
  const summary = [
    form.date === today ? "Aujourd'hui" : form.date === yesterday ? "Hier" : formatDayShort(form.date),
    form.paymentMethod && PAYMENT_LABELS[form.paymentMethod],
    form.description.trim(),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-6">
      <div>
        <label htmlFor={form.amountId} className="sr-only">
          {labels.amount}
        </label>
        <div
          className={cn(
            "flex items-baseline gap-2 border-b-2 border-input pb-1 transition-colors",
            income ? "focus-within:border-income" : "focus-within:border-primary",
          )}
        >
          <AmountInput
            id={form.amountId}
            value={form.amount}
            onValueChange={form.setAmount}
            enterKeyHint={form.categoryId ? "done" : "next"}
            aria-invalid={Boolean(form.errors.amount)}
            aria-describedby={form.errors.amount ? `${id}-amount-error` : undefined}
            onKeyDown={(event) => {
              // Sans catégorie, « Suivant » ferme le clavier et découvre la grille.
              if (event.key !== "Enter" || form.categoryId || !form.amount) return;
              event.preventDefault();
              event.currentTarget.blur();
            }}
            className="w-full min-w-0 bg-transparent text-5xl font-bold tracking-tight outline-none placeholder:text-input"
          />
          <span className="text-xl font-semibold text-muted-foreground">
            {currencyLabel({ currency: settings.currency, notation: "short" })}
          </span>
        </div>
        <FieldError id={`${id}-amount-error`}>{form.errors.amount}</FieldError>
        <div role="group" aria-label="Montants rapides" className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
          {QUICK_AMOUNTS[form.type].map((amount) => (
            <Chip
              key={amount}
              selected={form.amount === amount}
              className="px-2 tabular-nums"
              onClick={() => {
                form.setAmount(amount);
                form.blurAmount();
              }}
            >
              {formatInteger(amount)}
            </Chip>
          ))}
        </div>
      </div>

      <div id={form.categoriesId} role="group" aria-label={labels.category} aria-describedby={form.errors.category ? `${id}-category-error` : undefined}>
        <p className={legend}>
          {labels.category}{" "}
          {!form.categoryId && form.fallbackCategory && (
            <span className="font-normal">(sans choix : {form.fallbackCategory.name})</span>
          )}
        </p>
        <div className="-mx-1 grid grid-cols-4 gap-1">
          {form.categories.map((category) => {
            const selected = category.id === form.categoryId;
            return (
              <button
                key={category.id}
                type="button"
                aria-pressed={selected}
                onClick={() => form.setCategoryId(category.id)}
                className={cn(
                  "focus-ring flex flex-col items-center gap-1.5 rounded-xl px-1 pt-2 pb-2 transition-[background-color,scale] active:scale-95",
                  selected ? "bg-foreground text-background" : "hover:bg-secondary",
                )}
              >
                <CategoryIcon category={category} className={cn(selected && "bg-raised!")} />
                <span className="line-clamp-2 text-center text-xs leading-tight font-medium hyphens-auto">{category.name}</span>
              </button>
            );
          })}
        </div>
        <FieldError id={`${id}-category-error`}>{form.errors.category}</FieldError>
      </div>

      <div>
        <button
          type="button"
          aria-expanded={showDetails}
          aria-controls={`${id}-details`}
          onClick={() => setShowDetails(!showDetails)}
          className="focus-ring flex min-h-12 w-full items-center gap-3 rounded-xl bg-secondary px-4 py-2 text-left transition-colors hover:bg-accent"
        >
          <CalendarDays className="size-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="min-w-0 flex-1 truncate font-medium">{summary}</span>
          <span className="shrink-0 text-sm text-muted-foreground">{showDetails ? "Masquer" : "Détails"}</span>
          <ChevronDown aria-hidden className={cn("size-4 shrink-0 text-muted-foreground transition-transform", showDetails && "rotate-180")} />
        </button>
        <div id={`${id}-details`} hidden={!showDetails} className="mt-5 space-y-6">
          <div role="group" aria-label={labels.date}>
            <p className={legend}>{labels.date}</p>
            <div className="flex gap-2">
              <Chip selected={form.date === today} onClick={() => form.setDate(today)}>
                Aujourd&apos;hui
              </Chip>
              <Chip selected={form.date === yesterday} onClick={() => form.setDate(yesterday)}>
                Hier
              </Chip>
              {/* Le champ natif couvre la pastille : chaque téléphone ouvre son propre calendrier. */}
              <span
                className={cn(
                  "relative inline-flex h-11 items-center gap-1.5 rounded-full px-4 text-[0.9375rem] font-medium whitespace-nowrap focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring",
                  otherDate ? "bg-foreground text-background" : "bg-secondary",
                )}
              >
                <CalendarDays className="size-4" aria-hidden />
                {otherDate && form.date ? formatDayShort(form.date) : "Autre"}
                <input
                  type="date"
                  aria-label="Choisir une autre date"
                  value={form.date}
                  max={today}
                  onChange={(event) => event.target.value && form.setDate(event.target.value)}
                  onClick={(event) => {
                    try {
                      event.currentTarget.showPicker?.();
                    } catch {
                      // Certains navigateurs l'ouvrent déjà d'eux-mêmes.
                    }
                  }}
                  className="absolute inset-0 size-full cursor-pointer appearance-none opacity-0"
                />
              </span>
            </div>
            <FieldError id={`${id}-date-error`}>{form.errors.date}</FieldError>
          </div>

          <div>
            <label htmlFor={`${id}-description`} className={cn(legend, "block")}>
              Description <span className="font-normal">(facultatif)</span>
            </label>
            <Input
              id={`${id}-description`}
              value={form.description}
              onChange={(event) => form.setDescription(event.target.value)}
              maxLength={MAX_DESCRIPTION_LENGTH}
              placeholder={labels.example}
              enterKeyHint="done"
              autoComplete="off"
            />
          </div>

          <div role="group" aria-label={labels.method}>
            <p className={legend}>
              {labels.method} <span className="font-normal">(facultatif)</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {PAYMENT_METHODS.map((method) => {
                const selected = form.paymentMethod === method;
                return (
                  <Chip key={method} selected={selected} onClick={() => form.setPaymentMethod(selected ? null : method)}>
                    {PAYMENT_LABELS[method]}
                  </Chip>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
