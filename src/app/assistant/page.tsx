import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AssistantPage } from "@/features/assistant/assistant-page";
import { AI_ENABLED } from "@/lib/app";

export const metadata: Metadata = { title: "FLOUSS AI" };

export default function Page() {
  if (!AI_ENABLED) redirect("/");
  return <AssistantPage />;
}
