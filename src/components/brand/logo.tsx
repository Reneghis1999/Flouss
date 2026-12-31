import { APP_NAME } from "@/lib/app";
import { cn } from "@/lib/utils";

/** Le « F » dont la barre centrale est une pièce. Même tracé que `scripts/generate-icons.mjs`. */
export function LogoMark({ className, coinClassName = "fill-primary" }: { className?: string; coinClassName?: string }) {
  return (
    <svg viewBox="14 10 38 44" aria-hidden className={cn("h-7 w-auto fill-current", className)}>
      <path d="M22 12h22a5 5 0 0 1 0 10H28v25a5 5 0 0 1-10 0V16a4 4 0 0 1 4-4Z" />
      <circle cx="39" cy="34.5" r="6.5" className={coinClassName} />
    </svg>
  );
}

export function Logo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark />
      <span className="text-xl font-bold tracking-tight">{APP_NAME}</span>
    </span>
  );
}
