import type { Metadata } from "next";
import { AddPage } from "@/features/transactions/add-page";

export const metadata: Metadata = { title: "Ajouter un revenu" };

export default function Page() {
  return <AddPage type="income" />;
}
