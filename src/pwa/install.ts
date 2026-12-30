"use client";

import { useSyncExternalStore } from "react";
import type { ISODate } from "@/types";
import { todayISO } from "@/utils/dates";

/** Événement propre à Chromium, absent des types du DOM. */
interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

declare global {
  interface Window {
    __installPrompt?: InstallPromptEvent | null;
  }
}

export type InstallState =
  /** Déjà ouverte comme une application. */
  | "installed"
  /** Le navigateur sait installer en un geste. */
  | "available"
  /** iPhone et iPad : l'utilisateur passe par le menu Partager. */
  | "ios"
  /** Android sans installation en un geste : elle reste dans le menu du navigateur. Chrome attend souvent un premier toucher et 30 secondes. */
  | "android"
  /** Lien ouvert dans Facebook, Instagram… : rien ne s'installe de là. */
  | "embedded"
  | "unsupported";

/** Les navigateurs intégrés aux autres applications se nomment, ou se trahissent : `wv` sur Android, « Safari » absent sur iPhone. */
const EMBEDDED = /FBAN|FBAV|FB_IAB|Instagram|Snapchat|musical_ly|BytedanceWebview|TikTok|; wv\)/;

export function detectInstall({
  userAgent,
  touchPoints,
  standalone,
  prompt,
}: {
  userAgent: string;
  touchPoints: number;
  standalone: boolean;
  prompt: boolean;
}): InstallState {
  if (standalone) return "installed";
  if (prompt) return "available";
  // Les iPad récents se présentent comme des Mac, mais avec un écran tactile.
  const ios = /iPhone|iPad|iPod/.test(userAgent) || (/Macintosh/.test(userAgent) && touchPoints > 1);
  if (!ios && !/Android/.test(userAgent)) return "unsupported";
  if (EMBEDDED.test(userAgent) || (ios && !/Safari\//.test(userAgent))) return "embedded";
  return ios ? "ios" : "android";
}

function readState(): InstallState {
  return detectInstall({
    userAgent: navigator.userAgent,
    touchPoints: navigator.maxTouchPoints,
    standalone:
      matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true,
    prompt: Boolean(window.__installPrompt),
  });
}

/** Téléphone ou tablette, pas ordinateur. */
export const isPhone = () => detectInstall({ userAgent: navigator.userAgent, touchPoints: navigator.maxTouchPoints, standalone: false, prompt: false }) !== "unsupported";

/** L'invitation revient une fois par jour, à l'ouverture, tant que l'application n'est pas installée. */
export function shouldInvite({
  state,
  phone,
  dismissedAt,
  installedAt,
  today,
}: {
  state: InstallState;
  phone: boolean;
  dismissedAt: number | null;
  installedAt: number | null;
  today: ISODate;
}): boolean {
  if (!phone || state === "installed" || state === "unsupported") return false;
  // Une fois l'application installée, Chrome ne propose plus rien. S'il propose à nouveau, c'est qu'elle a été retirée.
  if (installedAt !== null && state !== "available") return false;
  return dismissedAt === null || todayISO(new Date(dismissedAt)) !== today;
}

function subscribe(onChange: () => void) {
  const onInstalled = () => {
    window.__installPrompt = null;
    onChange();
  };
  window.addEventListener("flouss:install", onChange);
  window.addEventListener("appinstalled", onInstalled);
  return () => {
    window.removeEventListener("flouss:install", onChange);
    window.removeEventListener("appinstalled", onInstalled);
  };
}

export function useInstallState(): InstallState {
  return useSyncExternalStore(subscribe, readState, () => "unsupported");
}

/** Ouvre la fenêtre d'installation du navigateur. À appeler depuis un geste de l'utilisateur. */
export async function promptInstall(): Promise<boolean> {
  const event = window.__installPrompt;
  if (!event) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  // L'événement ne sert qu'une fois.
  window.__installPrompt = null;
  window.dispatchEvent(new Event("flouss:install"));
  return outcome === "accepted";
}
