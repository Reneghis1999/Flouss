"use client";

import { Check, Trash2 } from "lucide-react";
import { useId, useState } from "react";
import { toast } from "sonner";
import { CategoryIcon } from "@/components/common/category-icon";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect } from "@/components/ui/native-select";
import { useAppData } from "@/hooks/use-app-data";
import { CATEGORY_COLORS, CATEGORY_ICONS, CATEGORY_ICON_NAMES } from "@/lib/category-icons";
import { countLabel } from "@/lib/transaction-types";
import { cn } from "@/lib/utils";
import { MAX_CATEGORY_NAME_LENGTH, addCategory, deleteCategory, updateCategory } from "@/services/categories";
import type { Category, TransactionType } from "@/types";

const legend = "mb-2.5 text-sm font-medium text-muted-foreground";

function DeleteCategoryDialog({
  category,
  open,
  onOpenChange,
  onDeleted,
}: {
  category: Category;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDeleted: () => void;
}) {
  const { expenseCategories, incomeCategories, transactions, budgets } = useAppData();
  const id = useId();
  const income = category.type === "income";
  const used = transactions.filter((t) => t.categoryId === category.id).length;
  const destinations = (income ? incomeCategories : expenseCategories).filter((c) => c.id !== category.id);
  const [moveTo, setMoveTo] = useState(
    () => (destinations.find((c) => c.id === (income ? "rev-autres" : "cat-autres")) ?? destinations[0])?.id ?? "",
  );
  const hasBudget = budgets.some((b) => b.categoryId === category.id);

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Supprimer « ${category.name} » ?`}
      description={
        used
          ? `${countLabel(used, category.type)} ${used < 2 ? "utilise" : "utilisent"} cette catégorie. Rien ne sera supprimé : choisis la catégorie qui prend le relais.${hasBudget ? " Son budget sera retiré." : ""}`
          : `Rien n'utilise cette catégorie.${hasBudget ? " Son budget sera retiré." : ""}`
      }
      confirmLabel={used ? "Déplacer et supprimer" : "Supprimer"}
      onConfirm={async () => {
        let moved = 0;
        const done = await attempt(async () => {
          moved = (await deleteCategory(category.id, used ? moveTo : undefined)).moved;
        });
        if (!done) return;
        const destination = destinations.find((c) => c.id === moveTo)?.name;
        toast.success(moved ? `Catégorie supprimée. ${countLabel(moved, category.type)} à retrouver dans ${destination}.` : "Catégorie supprimée.");
        onDeleted();
      }}
    >
      {used > 0 && (
        <div className="space-y-1.5">
          <Label htmlFor={id}>Déplacer vers</Label>
          <NativeSelect id={id} value={moveTo} onChange={(event) => setMoveTo(event.target.value)}>
            {destinations.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </div>
      )}
    </ConfirmDialog>
  );
}

export function CategorySheet({
  category,
  type,
  open,
  onClose,
}: {
  category: Category | null;
  /** Type d'une nouvelle catégorie. */
  type: TransactionType;
  open: boolean;
  onClose: () => void;
}) {
  const id = useId();
  const { expenseCategories, incomeCategories } = useAppData();
  const income = (category?.type ?? type) === "income";
  const categories = income ? incomeCategories : expenseCategories;
  const [name, setName] = useState(category?.name ?? "");
  const [icon, setIcon] = useState(category?.icon ?? "shapes");
  const [color, setColor] = useState<string>(
    // Une nouvelle catégorie reçoit la couleur la moins utilisée.
    () =>
      category?.color ??
      [...CATEGORY_COLORS].sort(
        (a, b) => categories.filter((c) => c.color === a.value).length - categories.filter((c) => c.color === b.value).length,
      )[0].value,
  );
  const [confirming, setConfirming] = useState(false);

  async function save() {
    const input = { name, icon, color };
    const done = await attempt(() => (category ? updateCategory(category.id, input) : addCategory(input, type)));
    if (!done) return;
    toast.success(category ? "Catégorie modifiée." : `Catégorie « ${name.trim()} » ajoutée.`);
    onClose();
  }

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title={income ? (category ? "Modifier la source" : "Nouvelle source de revenus") : category ? "Modifier la catégorie" : "Nouvelle catégorie"}
      onOpenAutoFocus={(event) => category && event.preventDefault()}
      footer={
        <div className="flex gap-2.5">
          {category && (
            <button
              type="button"
              onClick={() => setConfirming(true)}
              aria-label="Supprimer cette catégorie"
              className="focus-ring grid h-14 shrink-0 place-items-center rounded-xl bg-card px-4 text-brand-text transition-colors hover:bg-accent"
            >
              <Trash2 className="size-5" aria-hidden />
            </button>
          )}
          <Button type="submit" variant={income ? "income" : "brand"} size="xl" form={id} className="flex-1">
            Enregistrer
          </Button>
        </div>
      }
    >
      <form
        id={id}
        className="space-y-6"
        onSubmit={(event) => {
          event.preventDefault();
          void save();
        }}
      >
        <div className="flex items-end gap-3">
          <CategoryIcon category={{ icon, color }} className="size-14 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-1.5">
            <Label htmlFor={`${id}-name`}>Nom</Label>
            <Input
              id={`${id}-name`}
              value={name}
              onChange={(event) => setName(event.target.value)}
              maxLength={MAX_CATEGORY_NAME_LENGTH}
              placeholder={income ? "Ex. Loyer reçu" : "Ex. Tontine"}
              autoComplete="off"
            />
          </div>
        </div>

        <div role="group" aria-label="Couleur">
          <p className={legend}>Couleur</p>
          <div className="grid grid-cols-6 gap-2">
            {CATEGORY_COLORS.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-label={label}
                aria-pressed={color === value}
                onClick={() => setColor(value)}
                className="focus-ring grid h-11 place-items-center rounded-lg"
              >
                <span
                  className={cn("grid size-9 place-items-center rounded-full text-white transition-transform", color === value && "scale-110")}
                  style={{ backgroundColor: value }}
                >
                  {color === value && <Check className="size-5" strokeWidth={3} aria-hidden />}
                </span>
              </button>
            ))}
          </div>
        </div>

        <div role="group" aria-label="Icône">
          <p className={legend}>Icône</p>
          <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
            {CATEGORY_ICON_NAMES.map((iconName) => {
              const { icon: Icon, label } = CATEGORY_ICONS[iconName];
              return (
                <button
                  key={iconName}
                  type="button"
                  aria-label={label}
                  aria-pressed={icon === iconName}
                  onClick={() => setIcon(iconName)}
                  className={cn(
                    "focus-ring grid h-11 place-items-center rounded-lg transition-colors",
                    icon === iconName ? "bg-foreground text-background" : "hover:bg-accent",
                  )}
                >
                  <Icon className="size-5" aria-hidden />
                </button>
              );
            })}
          </div>
        </div>
      </form>
      {category && (
        <DeleteCategoryDialog category={category} open={confirming} onOpenChange={setConfirming} onDeleted={onClose} />
      )}
    </SheetPanel>
  );
}
