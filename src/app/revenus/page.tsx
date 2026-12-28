import type { Metadata } from "next";
import { IncomePage } from "@/features/income/income-page";

export const metadata: Metadata = { title: "Revenus" };

export default function Page() {
  return <IncomePage />;
}
