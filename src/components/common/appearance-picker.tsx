"use client";

import { Check } from "lucide-react";
import { CATEGORY_COLORS, CATEGORY_ICONS, CATEGORY_ICON_NAMES } from "@/lib/category-icons";
import { cn } from "@/lib/utils";

const legend = "mb-2.5 text-sm font-medium text-muted-foreground";

/** Couleur et icône d'une catégorie ou d'un objectif d'épargne. */
export function AppearancePicker({
  color,
  onColorChange,
  icon,
  onIconChange,
}: {
  color: string;
  onColorChange: (color: string) => void;
  icon: string;
  onIconChange: (icon: string) => void;
}) {
  return (
    <>
      <div role="group" aria-label="Couleur">
        <p className={legend}>Couleur</p>
        <div className="grid grid-cols-6 gap-2">
          {CATEGORY_COLORS.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-label={label}
              aria-pressed={color === value}
              onClick={() => onColorChange(value)}
              className="focus-ring grid h-11 place-items-center rounded-lg"
            >
              <span
                className={cn("grid size-9 place-items-center rounded-full text-white transition-transform", color === value && "scale-110")}
                style={{ backgroundColor: value }}
              >
                {color === value && <Check className="size-5" strokeWidth={3} aria-hidden />}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div role="group" aria-label="Icône">
        <p className={legend}>Icône</p>
        <div className="grid grid-cols-6 gap-2 sm:grid-cols-8">
          {CATEGORY_ICON_NAMES.map((name) => {
            const { icon: Icon, label } = CATEGORY_ICONS[name];
            return (
              <button
                key={name}
                type="button"
                aria-label={label}
                aria-pressed={icon === name}
                onClick={() => onIconChange(name)}
                className={cn(
                  "focus-ring grid h-11 place-items-center rounded-lg transition-colors",
                  icon === name ? "bg-foreground text-background" : "hover:bg-accent",
                )}
              >
                <Icon className="size-5" aria-hidden />
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
