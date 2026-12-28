"use client";

import { useSyncExternalStore } from "react";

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
  /** Safari iOS : l'utilisateur passe par le menu Partager. */
  | "ios"
  | "unsupported";

function readState(): InstallState {
  const standalone =
    matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  if (standalone) return "installed";
  if (window.__installPrompt) return "available";
  // Les iPad récents se présentent comme des Mac, mais avec un écran tactile.
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  return ios ? "ios" : "unsupported";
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
