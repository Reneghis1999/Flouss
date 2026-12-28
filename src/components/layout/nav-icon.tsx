import type { NavItem } from "./nav-items";

export function NavIcon({ item, className }: { item: NavItem; className?: string }) {
  if (item.icon) return <item.icon className={className} aria-hidden strokeWidth={2} />;
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={className} aria-hidden>
      <circle cx="12" cy="12" r="3.4" fill="currentColor" stroke="none" />
      <path d="M12 3a9 9 0 0 1 9 9M12 21a9 9 0 0 1-9-9" />
    </svg>
  );
}
