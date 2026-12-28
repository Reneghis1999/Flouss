import { createDefaultCategories } from "@/database/default-categories";
import type { Expense, Income } from "@/types";

let sequence = 0;

export function expense(date: string, amount: number, overrides: Partial<Expense> = {}): Expense {
  sequence += 1;
  return {
    id: `e${sequence}`,
    type: "expense",
    amount,
    date,
    categoryId: "cat-alimentation",
    description: "",
    paymentMethod: null,
    createdAt: sequence,
    updatedAt: sequence,
    ...overrides,
  };
}

export function income(date: string, amount: number, overrides: Partial<Income> = {}): Income {
  sequence += 1;
  return {
    id: `r${sequence}`,
    type: "income",
    amount,
    date,
    categoryId: "rev-salaire",
    description: "",
    paymentMethod: null,
    createdAt: sequence,
    updatedAt: sequence,
    ...overrides,
  };
}

export const categories = new Map(createDefaultCategories(0).map((c) => [c.id, c]));
