import type { Metadata } from "next";
import { AddPage } from "@/features/transactions/add-page";

export const metadata: Metadata = { title: "Ajouter une dépense" };

export default function Page() {
  return <AddPage type="expense" />;
}
