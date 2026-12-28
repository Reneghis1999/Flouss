import { BRAND } from "./app";
import { applyTheme, getThemePreference } from "./theme";

/** Assez pour être vu, trop peu pour faire attendre. */
const DURATION = 900;

/** Exécuté avant le premier affichage : la barre d'état du téléphone prend la couleur de l'écran de lancement. */
export const SPLASH_SCRIPT = `(function(){var m=document.querySelector('meta[name="theme-color"]');if(m)m.content="${BRAND.red}"})()`;

/**
 * Écran de lancement : montré à chaque ouverture de page et, sur téléphone, à chaque retour dans l'application.
 * À appeler quand les données sont prêtes. Renvoie de quoi arrêter.
 *
 * Il est remis en place au moment du départ, pas au retour : l'application n'apparaît donc pas un instant avant lui,
 * et l'aperçu des applications ouvertes ne montre aucun montant.
 */
export function runSplash(): () => void {
  const root = document.documentElement;
  const splash = document.getElementById("splash");
  // Sur ordinateur, passer d'un onglet à l'autre n'est pas quitter l'application.
  const phone = window.matchMedia("(pointer: coarse)");
  let timer: ReturnType<typeof setTimeout> | undefined;

  function endAfter(delay: number) {
    timer = setTimeout(() => {
      root.dataset.splash = "done";
      applyTheme(getThemePreference());
    }, delay);
  }

  function onLeave() {
    if (!document.hidden || !phone.matches) return;
    clearTimeout(timer);
    timer = undefined;
    root.dataset.splash = "back";
    document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')?.setAttribute("content", BRAND.red);
  }

  function onReturn() {
    if (!document.hidden && root.dataset.splash === "back" && timer === undefined) endAfter(DURATION);
  }

  // Un doigt posé sur l'écran de lancement ne doit pas fermer la saisie restée ouverte dessous.
  const ignore = (event: Event) => event.stopPropagation();

  // La durée du premier affichage se compte depuis l'ouverture de la page.
  if (!root.dataset.splash) endAfter(Math.max(0, DURATION - performance.now()));
  else onReturn();

  document.addEventListener("visibilitychange", onLeave);
  document.addEventListener("visibilitychange", onReturn);
  // Secours si le téléphone n'annonce pas le retour autrement.
  window.addEventListener("pageshow", onReturn);
  window.addEventListener("focus", onReturn);
  splash?.addEventListener("pointerdown", ignore);
  return () => {
    clearTimeout(timer);
    document.removeEventListener("visibilitychange", onLeave);
    document.removeEventListener("visibilitychange", onReturn);
    window.removeEventListener("pageshow", onReturn);
    window.removeEventListener("focus", onReturn);
    splash?.removeEventListener("pointerdown", ignore);
  };
}
