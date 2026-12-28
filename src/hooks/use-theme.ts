"use client";

import { useSyncExternalStore } from "react";
import { getThemePreference, subscribeTheme } from "@/lib/theme";

export function useThemePreference() {
  return useSyncExternalStore(subscribeTheme, getThemePreference, () => "system" as const);
}
