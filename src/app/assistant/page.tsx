import type { Metadata } from "next";
import { AssistantPage } from "@/features/assistant/assistant-page";

export const metadata: Metadata = { title: "FLOUSS AI" };

export default function Page() {
  return <AssistantPage />;
}
