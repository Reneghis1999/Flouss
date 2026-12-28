import type { Metadata } from "next";
import { SavingsPage } from "@/features/savings/savings-page";

export const metadata: Metadata = { title: "Épargne" };

export default function Page() {
  return <SavingsPage />;
}
