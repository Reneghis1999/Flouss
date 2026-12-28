import { createElement } from "react";
import { getCategoryIcon } from "@/lib/category-icons";
import { cn } from "@/lib/utils";
import type { Category } from "@/types";

/** Pastille d'une catégorie : icône dans sa couleur, sur un voile de la même teinte. */
export function CategoryIcon({
  category,
  className,
}: {
  category: Pick<Category, "icon" | "color"> | undefined;
  className?: string;
}) {
  const color = category?.color ?? "#97A0AF";
  return (
    <span
      aria-hidden
      className={cn("grid size-11 shrink-0 place-items-center rounded-full", className)}
      style={{
        backgroundColor: `color-mix(in srgb, ${color} 15%, var(--raised))`,
        color: `color-mix(in srgb, ${color} 88%, var(--foreground))`,
      }}
    >
      {createElement(getCategoryIcon(category?.icon), { className: "size-[46%]", strokeWidth: 2.2 })}
    </span>
  );
}
