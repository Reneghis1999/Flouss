import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

/** Fond d'encre, coins amples. La classe `dark` y bascule toutes les couleurs, quel que soit le thème choisi. */
export const heroSurface = "hero dark rounded-[1.75rem] p-5";

/** Le chiffre principal d'un écran. Une seule par page : c'est elle qu'on lit en premier. */
export function Hero({ className, ...props }: ComponentProps<"section">) {
  return <section className={cn(heroSurface, "sm:p-7", className)} {...props} />;
}

/** Deux chiffres secondaires, côte à côte sous le principal. */
export function HeroFigures({ className, ...props }: ComponentProps<"dl">) {
  return <dl className={cn("mt-5 grid grid-cols-2 gap-x-5 border-t pt-4", className)} {...props} />;
}
