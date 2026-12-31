import { AssistantHead } from "@/components/brand/assistant-avatar";
import type { NavItem } from "./nav-items";

export function NavIcon({ item, className }: { item: NavItem; className?: string }) {
  if (item.icon) return <item.icon className={className} aria-hidden strokeWidth={2} />;
  return <AssistantHead className={className} />;
}
