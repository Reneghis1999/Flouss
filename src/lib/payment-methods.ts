import type { PaymentMethod } from "@/types";

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  cash: "Espèces",
  tmoney: "TMoney",
  flooz: "Flooz",
  card: "Carte bancaire",
  transfer: "Virement bancaire",
  other: "Autre",
};
